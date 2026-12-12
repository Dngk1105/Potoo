"use client";

import * as React from "react";
import type { RoomPlace } from "@/core/contracts";
import { Check, CameraOff, WifiOff, Crown } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge, cn, getUserInitials } from "@/core/ui";
import { personTone } from "../logic/person-tone";
import { isReady, UNKNOWN_PRESENCE } from "../logic/presence";
import { useRoom } from "../state/room-provider";

/** Stable keys for what someone is doing. The words come from the translations. */
type ParticipantStatus = "offline" | "ready" | "noCamera" | "viewingStrip" | RoomPlace;

/** Where someone is, or READY, as a key and as its words. */
export function useParticipantStatus(userId: string): {
  ready: boolean;
  status: ParticipantStatus;
  label: string;
} {
  const t = useTranslations("room.participantTile");
  const { presence, online, info, withVideo } = useRoom();
  const current = presence[userId] ?? UNKNOWN_PRESENCE;
  const ready = online.has(userId) && isReady(current, info.boothVersion);
  const text: Record<ParticipantStatus, string> = {
    offline: t("offline"),
    ready: t("ready"),
    noCamera: t("noCamera"),
    viewingStrip: t("viewingStrip"),
    lobby: t("placeLobby"),
    booth: t("placeBooth"),
    gallery: t("placeGallery"),
    studio: t("placeStudio"),
  };
  let status: ParticipantStatus = current.place;
  if (!online.has(userId)) status = "offline";
  else if (ready) status = "ready";
  else if (current.place === "lobby" && !withVideo.has(userId)) status = "noCamera";
  // In the booth, but with no session running any more, they are looking at the strip.
  else if (current.place === "booth" && !info.session) status = "viewingStrip";
  return { ready, status, label: text[status] };
}

/** Where someone is, or READY. */
export function useParticipantLabel(userId: string): { ready: boolean; label: string } {
  const { ready, label } = useParticipantStatus(userId);
  return { ready, label };
}

/** Shows the person's video element here. The last tile to mount gets it. */
function VideoSlot({ userId }: { userId: string }) {
  const { connection, withVideo } = useRoom();
  const slot = React.useRef<HTMLDivElement>(null);
  const hasVideo = withVideo.has(userId);

  React.useLayoutEffect(() => {
    const video = hasVideo ? connection.video(userId) : undefined;
    if (!video || !slot.current) return;
    slot.current.append(video);
    void video.play().catch(() => {});
  }, [connection, hasVideo, userId]);

  return <div ref={slot} data-slot="participant-video" className="absolute inset-0" />;
}

// Live video, camera off, or dropped out and waiting to come back.
function tileFrame(hasVideo: boolean, offline: boolean): string {
  if (offline) return "border-2 border-dashed border-mango-deep bg-mango-soft";
  if (hasVideo) return "border-4 border-sticker bg-muted shadow-md";
  return "border-2 border-dashed border-border-control bg-secondary";
}

function TileCorner({ hasVideo, offline }: { hasVideo: boolean; offline: boolean }) {
  if (offline) {
    return (
      <WifiOff
        aria-hidden="true"
        className="absolute top-2 right-2 size-5 animate-pulse text-mango-ink motion-reduce:animate-none"
      />
    );
  }
  if (hasVideo) return null;
  return (
    <CameraOff aria-hidden="true" className="absolute top-2 right-2 size-5 text-muted-foreground" />
  );
}

export type ParticipantTileProps = { userId: string; compact?: boolean; className?: string };

export function ParticipantTile({ userId, compact = false, className }: ParticipantTileProps) {
  const room = useRoom();
  const t = useTranslations("room.participantTile");
  const { ready, status, label } = useParticipantStatus(userId);
  const hasVideo = room.withVideo.has(userId);
  const name =
    room.info.members.find((member) => member.userId === userId)?.name ?? t("unknownMember");

  return (
    <div
      data-slot="participant-tile"
      data-user-id={userId}
      data-ready={ready}
      className={cn(
        "relative aspect-4/3 overflow-hidden rounded-xl",
        tileFrame(hasVideo, status === "offline"),
        ready && !compact && "ring-4 ring-ready",
        className,
      )}
    >
      <div className="absolute inset-0 flex items-center justify-center">
        <span
          className={cn(
            "flex items-center justify-center rounded-full font-display",
            compact ? "size-10 text-base" : "size-16 text-2xl",
            personTone(room.info.members, userId),
          )}
        >
          {getUserInitials(name)}
        </span>
      </div>
      <TileCorner hasVideo={hasVideo} offline={status === "offline"} />
      <VideoSlot userId={userId} />
      {compact ? null : (
        <div className="absolute inset-x-1.5 bottom-1.5 flex flex-wrap items-center gap-1">
          <span
            className={cn(
              "inline-flex max-w-full items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
              personTone(room.info.members, userId),
            )}
          >
            <span className="truncate">
              {name}
              {userId === room.userId ? t("you") : ""}
            </span>
            {userId === room.info.hostId ? (
              <>
                <Crown className="size-3 shrink-0" aria-hidden="true" />
                <span className="sr-only">{t("host")}</span>
              </>
            ) : null}
          </span>
          <Badge
            variant="secondary"
            data-slot="participant-status"
            className={cn(
              ready && "bg-ready text-ready-ink",
              // Two chips would cover the face on a phone; what is usual goes without saying.
              (status === "lobby" || status === "booth") && "max-sm:sr-only",
            )}
          >
            {ready ? <Check aria-hidden="true" /> : null}
            {label}
          </Badge>
        </div>
      )}
    </div>
  );
}
