"use client";

import type * as React from "react";
import Link from "next/link";
import { DoorOpen, Images, Pencil } from "lucide-react";
import { Button, cn, toast } from "@/core/ui";
import { formatRoomPinDisplay } from "../logic/join-input";
import { isReady } from "../logic/presence";
import type { RoomPlace } from "@/core/contracts";
import { useRoom } from "../state/room-provider";
import { InviteDialog } from "./invite-dialog";
import { LeaveRoomButton } from "./leave-room";
import { ROOM_BAR_BUTTON, ROOM_BAR_LABEL, RoomBar } from "./room-bar";

const STATUS_LABELS = {
  connecting: "Đang kết nối",
  connected: "Đã kết nối",
  lost: "Mất kết nối",
  replaced: "Đang mở ở máy khác",
  gone: "Bạn không còn trong room",
} as const;

/** Other pages of the room. `Link`, because a full page load drops the call. */
const PAGES = [
  { place: "lobby", label: "Lobby", Icon: DoorOpen },
  { place: "gallery", label: "Gallery", Icon: Images },
  { place: "studio", label: "Studio", Icon: Pencil },
] as const;

/** How the call is doing, and a way back in when it is lost. */
export function CallStatus() {
  const { status } = useRoom();
  return (
    <span
      data-slot="call-status"
      className={cn(
        "whitespace-nowrap",
        // On a phone there is only room for trouble.
        status === "connected" ? "sr-only sm:not-sr-only" : "font-semibold text-destructive",
      )}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

export function RejoinButton() {
  const { status, connection } = useRoom();
  if (status !== "lost") return null;
  return (
    <Button type="button" size="sm" onClick={connection.rejoin}>
      Vào lại
    </Button>
  );
}

export type RoomHeaderProps = {
  /** The page it is on. */
  place: Exclude<RoomPlace, "booth">;
  /** More buttons, before "Mời bạn". */
  children?: React.ReactNode;
};

/** On top of the room's pages, in place of the app's own header. */
export function RoomHeader({ place, children }: RoomHeaderProps) {
  const { info, isHost, presence, userId } = useRoom();
  const host = info.members.find(({ userId: id }) => id === info.hostId);
  const ready = isReady(presence[userId], info.boothVersion);
  const Title = place === "lobby" ? "h1" : "p";
  return (
    <RoomBar
      title={
        <Title className="truncate font-display text-xl sm:text-2xl">
          {info.name || `Room của ${host?.name ?? "bạn"}`}
        </Title>
      }
      detail={
        <>
          <span className="font-semibold whitespace-nowrap tabular-nums">
            PIN {formatRoomPinDisplay(info.pin)}
          </span>
          <CallStatus />
        </>
      }
    >
      <RejoinButton />
      {PAGES.filter(
        // Only the host decorates the strip to come.
        (page) => page.place !== place && (page.place !== "studio" || isHost),
      ).map(({ place: to, label, Icon }) => (
        <Button key={to} asChild size="sm" variant="ghost" className={ROOM_BAR_BUTTON}>
          <Link
            href={`/room/${info.id}/${to}`}
            onClick={() => {
              if (ready && to !== "lobby")
                toast({ title: "Bạn chưa READY nữa", description: "Về lobby rồi bấm READY lại." });
            }}
          >
            <Icon aria-hidden="true" />
            <span className={ROOM_BAR_LABEL}>{label}</span>
          </Link>
        </Button>
      ))}
      {children}
      <InviteDialog />
      <LeaveRoomButton />
    </RoomBar>
  );
}
