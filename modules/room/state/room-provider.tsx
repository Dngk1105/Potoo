"use client";

import * as React from "react";
import { useSelectedLayoutSegment } from "next/navigation";
import {
  createAdapterSelector,
  createRealAdapterFactories,
  createSupabaseBrowserAuthClient,
} from "@/core/adapters";
import type { RoomPlace } from "@/core/contracts";
import { fetchRoomInfo, type RoomInfo } from "../data/room-info";
import { createMediaElements } from "./media-elements";
import { createRoomConnection, type RoomConnection, type RoomSnapshot } from "./room-connection";

type RoomContextValue = RoomSnapshot & { userId: string; connection: RoomConnection };

const RoomContext = React.createContext<RoomContextValue | null>(null);

/** Room state and actions. Only inside /room/[id] (see RoomProvider). */
export function useRoom(): RoomContextValue {
  const value = React.useContext(RoomContext);
  if (!value) throw new Error("useRoom needs a RoomProvider above it");
  return value;
}

function connectTo(userId: string, initialInfo: RoomInfo, media: "real" | "mock"): RoomConnection {
  const factories = createRealAdapterFactories();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
  return createRoomConnection({
    userId,
    initialInfo,
    ...factories.realRealtime(),
    mediaSource: createAdapterSelector({ realtime: "real", media }, factories).getMediaSource(),
    elements: createMediaElements(),
    fetchInfo: () => fetchRoomInfo(createSupabaseBrowserAuthClient(url, key), initialInfo.id),
  });
}

const PLACES: Record<string, RoomPlace> = { gallery: "gallery", studio: "studio", booth: "booth" };

export type RoomProviderProps = {
  userId: string;
  initialInfo: RoomInfo;
  media: "real" | "mock";
  children: React.ReactNode;
};

/**
 * Keeps the call alive while people move between the room's pages. It must sit in the layout:
 * with cacheComponents, Next.js hides the page being left and runs its effect cleanups.
 */
export function RoomProvider({ userId, initialInfo, media, children }: RoomProviderProps) {
  const [connection] = React.useState(() => connectTo(userId, initialInfo, media));
  const snapshot = React.useSyncExternalStore(
    connection.subscribe,
    connection.getSnapshot,
    connection.getSnapshot,
  );
  const place = PLACES[useSelectedLayoutSegment() ?? ""] ?? "lobby";

  React.useEffect(() => connection.start(), [connection]);
  React.useEffect(() => connection.goTo(place), [connection, place]);

  const value = React.useMemo(
    () => ({ ...snapshot, userId, connection }),
    [snapshot, userId, connection],
  );
  return <RoomContext.Provider value={value}>{children}</RoomContext.Provider>;
}
