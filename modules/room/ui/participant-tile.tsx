"use client";

import * as React from "react";
import type { RoomPlace } from "@/core/contracts";
import { Check, WifiOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge, cn } from "@/core/ui";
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
function mediaFrame(hasVideo: boolean, offline: boolean): string {
  if (offline) return "border-mango-deep bg-mango-soft";
  if (hasVideo) return "border-border-control bg-muted";
  return "border-dashed border-border-control bg-secondary";
}

/** A crossed-out camera in a ring, and the words under it. */
function CameraOffMark({ compact }: { compact: boolean }) {
  const t = useTranslations("room.participantTile");
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5">
      <svg viewBox="0 0 72 72" aria-hidden="true" className={compact ? "size-10" : "size-16"}>
        <circle
          cx="36"
          cy="36"
          r="33"
          className="fill-mango-soft stroke-foreground"
          strokeWidth="3"
        />
        <path
          d="M22 28h20l6 6v12H22z"
          className="fill-none stroke-foreground"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        <line
          x1="18"
          y1="20"
          x2="54"
          y2="52"
          className="stroke-destructive"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      </svg>
      {compact ? null : (
        <span className="text-sm font-extrabold text-muted-foreground">{t("cameraOffTile")}</span>
      )}
    </div>
  );
}

function Offline() {
  return (
    <div className="absolute inset-0 flex items-center justify-center">
      <WifiOff
        aria-hidden="true"
        className="size-8 animate-pulse text-mango-ink motion-reduce:animate-none"
      />
    </div>
  );
}

/** Name, host and status under the video, never over the face. */
export function ParticipantTags({ userId }: { userId: string }) {
  const room = useRoom();
  const { ready, label } = useParticipantStatus(userId);
  const t = useTranslations("room.participantTile");
  const name =
    room.info.members.find((member) => member.userId === userId)?.name ?? t("unknownMember");
  return (
    <div data-slot="tile-tags" className="flex flex-wrap items-center gap-1">
      <Badge className={cn("max-w-full", personTone(room.info.members, userId))}>
        <span className="truncate">
          {name}
          {userId === room.userId ? t("you") : ""}
        </span>
      </Badge>
      {userId === room.info.hostId ? <Badge variant="secondary">{t("host")}</Badge> : null}
      <Badge
        variant="secondary"
        data-slot="participant-status"
        className={cn(ready && "bg-ready text-ready-ink")}
      >
        {ready ? <Check aria-hidden="true" /> : null}
        {label}
      </Badge>
    </div>
  );
}

export type ParticipantTileProps = {
  userId: string;
  compact?: boolean;
  /** Off where the caller lays something over the video and puts `ParticipantTags` below it. */
  tags?: boolean;
  className?: string;
};

export function ParticipantTile({
  userId,
  compact = false,
  tags = true,
  className,
}: ParticipantTileProps) {
  const room = useRoom();
  const { ready, status } = useParticipantStatus(userId);
  const hasVideo = room.withVideo.has(userId);
  const offline = status === "offline";

  return (
    <div
      data-slot="participant-tile"
      data-user-id={userId}
      data-ready={ready}
      className={cn("flex min-w-0 flex-col gap-2", className)}
    >
      <div
        data-slot="participant-media"
        className={cn(
          "relative aspect-4/3 overflow-hidden rounded-[14px] border-2",
          mediaFrame(hasVideo, offline),
          ready && !compact && "ring-4 ring-ready",
        )}
      >
        {offline ? <Offline /> : null}
        {!offline && !hasVideo ? <CameraOffMark compact={compact} /> : null}
        <VideoSlot userId={userId} />
      </div>
      {compact || !tags ? null : <ParticipantTags userId={userId} />}
    </div>
  );
}
