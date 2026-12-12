"use client";

import * as React from "react";
import { useSelectedLayoutSegment } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  createMockMediaSource,
  createRealAdapterFactories,
  createSupabaseBrowserAuthClient,
} from "@/core/adapters";
import type { MediaSource, PersonLook, RoomPlace } from "@/core/contracts";
import { toast } from "@/core/ui";
import { fetchRoomInfo, type RoomInfo } from "../data/room-info";
import { readDeviceChoice, saveDeviceChoice } from "./device-choice";
import type { Device } from "./devices";
import { readLookChoice, saveLookChoice } from "./look-choice";
import { createMediaElements } from "./media-elements";
import { createRoomConnection, type RoomConnection, type RoomSnapshot } from "./room-connection";

type RoomContextValue = RoomSnapshot & {
  userId: string;
  isHost: boolean;
  connection: RoomConnection;
  /** Turn the camera or mic on or off, and remember it for after F5. */
  toggleDevice: (device: Device) => void;
  /** Front or back camera. Not while this person is in a running session. */
  flipCamera: () => Promise<void>;
  /** Choose own filter and accessories, and remember them for after F5. */
  changeLook: (look: PersonLook) => void;
};

const RoomContext = React.createContext<RoomContextValue | null>(null);

/** Room state and actions. Only inside /room/[id] (see RoomProvider). */
export function useRoom(): RoomContextValue {
  const value = React.useContext(RoomContext);
  if (!value) throw new Error("useRoom needs a RoomProvider above it");
  return value;
}

/** Real webcam, or the sample video when MEDIA_ADAPTER=mock. */
export function createMediaSource(media: "real" | "mock"): MediaSource {
  return media === "mock" ? createMockMediaSource() : createRealAdapterFactories().realMedia();
}

function connectTo(userId: string, initialInfo: RoomInfo, media: "real" | "mock"): RoomConnection {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
  return createRoomConnection({
    userId,
    initialInfo,
    ...createRealAdapterFactories().realRealtime(),
    mediaSource: createMediaSource(media),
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
  const t = useTranslations("room.roomProvider");
  const [connection] = React.useState(() => connectTo(userId, initialInfo, media));
  const snapshot = React.useSyncExternalStore(
    connection.subscribe,
    connection.getSnapshot,
    connection.getSnapshot,
  );
  const place = PLACES[useSelectedLayoutSegment() ?? ""] ?? "lobby";

  React.useEffect(() => {
    const stop = connection.start();
    const look = readLookChoice();
    if (look) connection.setLook(look);
    const wanted = readDeviceChoice();
    if (wanted.camera) void connection.startDevice("camera");
    if (wanted.mic) void connection.startDevice("mic");
    return stop;
  }, [connection]);
  React.useEffect(
    () =>
      connection.onArrival((names) => {
        toast({ title: t("arrived", { names: names.join(", ") }) });
      }),
    [connection, t],
  );
  React.useEffect(
    () =>
      connection.onNudge(() => {
        toast({ title: t("nudgeTitle"), description: t("nudgeDescription") });
      }),
    [connection, t],
  );
  React.useEffect(() => connection.goTo(place), [connection, place]);

  const value = React.useMemo(
    () => ({
      ...snapshot,
      userId,
      isHost: snapshot.info.hostId === userId,
      connection,
      toggleDevice(device: Device) {
        const turnOn = snapshot.devices[device] === "off";
        saveDeviceChoice({ [device]: turnOn });
        if (turnOn) void connection.startDevice(device);
        else connection.stopDevice(device);
      },
      async flipCamera() {
        if (snapshot.info.session?.memberIds.includes(userId)) return;
        if (!(await connection.switchCamera())) {
          toast({
            title: t("flipFailedTitle"),
            description: t("flipFailedDescription"),
            variant: "destructive",
          });
        }
      },
      changeLook(look: PersonLook) {
        saveLookChoice(look);
        connection.setLook(look);
      },
    }),
    [snapshot, userId, connection, t],
  );
  return <RoomContext.Provider value={value}>{children}</RoomContext.Provider>;
}
