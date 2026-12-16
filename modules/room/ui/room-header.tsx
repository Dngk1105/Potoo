"use client";

import type * as React from "react";
import { DoorOpen, Images, Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import type { RoomPlace } from "@/core/contracts";
import { Button, cn, toast } from "@/core/ui";
import { formatRoomPinDisplay } from "../logic/join-input";
import { isReady } from "../logic/presence";
import { useRoom } from "../state/room-provider";
import { InviteDialog } from "./invite-dialog";
import { LeaveRoomButton } from "./leave-room";
import { ROOM_BAR_BUTTON, ROOM_BAR_LABEL, RoomBar } from "./room-bar";

/** Other pages of the room. `Link`, because a full page load drops the call. */
const PAGES = [
  { place: "lobby", Icon: DoorOpen },
  { place: "gallery", Icon: Images },
  { place: "studio", Icon: Pencil },
] as const;

/** How the call is doing, and a way back in when it is lost. */
export function CallStatus() {
  const { status } = useRoom();
  const t = useTranslations("room.callStatus");
  const labels = {
    connecting: t("connecting"),
    connected: t("connected"),
    lost: t("lost"),
    replaced: t("replaced"),
    gone: t("gone"),
  };
  return (
    <span
      data-slot="call-status"
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap",
        status !== "connected" && "font-semibold text-destructive",
      )}
    >
      {status === "connected" ? <span aria-hidden="true" className="pb-live-dot" /> : null}
      {labels[status]}
    </span>
  );
}

export function RejoinButton() {
  const { status, connection } = useRoom();
  const t = useTranslations("room.rejoinButton");
  if (status !== "lost") return null;
  return (
    <Button type="button" size="sm" onClick={connection.rejoin}>
      {t("label")}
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
  const t = useTranslations("room.roomHeader");
  const pageLabels = {
    lobby: t("pageLobby"),
    gallery: t("pageGallery"),
    studio: t("pageStudio"),
  };
  const host = info.members.find(({ userId: id }) => id === info.hostId);
  const ready = isReady(presence[userId], info.boothVersion);
  const Title = place === "lobby" ? "h1" : "p";
  return (
    <RoomBar
      trailing={<LeaveRoomButton />}
      title={
        <Title className="font-display text-xl break-words sm:truncate sm:text-2xl">
          {info.name || t("roomOf", { name: host?.name ?? t("fallbackName") })}
        </Title>
      }
      detail={
        <>
          <span className="whitespace-nowrap tabular-nums">
            {t("pin", { pin: formatRoomPinDisplay(info.pin) })}
          </span>
          <span aria-hidden="true">·</span>
          <CallStatus />
        </>
      }
    >
      <RejoinButton />
      {PAGES.filter(
        // Only the host decorates the strip to come.
        (page) => page.place !== place && (page.place !== "studio" || isHost),
      ).map(({ place: to, Icon }) => (
        <Button key={to} asChild size="sm" variant="ghost" className={ROOM_BAR_BUTTON}>
          <Link
            href={`/room/${info.id}/${to}`}
            onClick={() => {
              if (ready && to !== "lobby")
                toast({ title: t("notReadyTitle"), description: t("notReadyDescription") });
            }}
          >
            <Icon aria-hidden="true" />
            <span className={ROOM_BAR_LABEL}>{pageLabels[to]}</span>
          </Link>
        </Button>
      ))}
      {children}
      <InviteDialog />
    </RoomBar>
  );
}
