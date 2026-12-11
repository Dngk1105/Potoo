"use client";

import * as React from "react";
import type { RoomPlace } from "@/core/contracts";
import { Check, Crown } from "lucide-react";
import { Badge, cn, getUserInitials } from "@/core/ui";
import { personTone } from "../logic/person-tone";
import { isReady, UNKNOWN_PRESENCE } from "../logic/presence";
import { useRoom } from "../state/room-provider";

const PLACE_LABELS: Record<RoomPlace, string> = {
  lobby: "Chưa READY",
  booth: "Đang chụp",
  gallery: "Đang xem gallery",
  studio: "Đang ở studio",
};

/** Where someone is, or READY. */
export function useParticipantLabel(userId: string): { ready: boolean; label: string } {
  const { presence, online, info, withVideo } = useRoom();
  if (!online.has(userId)) return { ready: false, label: "Mất kết nối" };
  const current = presence[userId] ?? UNKNOWN_PRESENCE;
  const ready = isReady(current, info.boothVersion);
  if (ready) return { ready, label: "READY" };
  if (current.place === "lobby" && !withVideo.has(userId)) return { ready, label: "Chưa bật cam" };
  // In the booth, but with no session running any more, they are looking at the strip.
  if (current.place === "booth" && !info.session) return { ready, label: "Đang xem strip" };
  return { ready, label: PLACE_LABELS[current.place] };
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

export type ParticipantTileProps = { userId: string; compact?: boolean; className?: string };

export function ParticipantTile({ userId, compact = false, className }: ParticipantTileProps) {
  const room = useRoom();
  const { ready, label } = useParticipantLabel(userId);
  const name = room.info.members.find((member) => member.userId === userId)?.name ?? "Thành viên";

  return (
    <div
      data-slot="participant-tile"
      data-user-id={userId}
      data-ready={ready}
      className={cn(
        "relative aspect-4/3 overflow-hidden rounded-2xl border-4 border-sticker bg-muted shadow-md",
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
              {userId === room.userId ? " (bạn)" : ""}
            </span>
            {userId === room.info.hostId ? (
              <>
                <Crown className="size-3 shrink-0" aria-hidden="true" />
                <span className="sr-only">Host</span>
              </>
            ) : null}
          </span>
          <Badge
            variant="secondary"
            data-slot="participant-status"
            className={cn(
              ready && "bg-ready text-ready-ink",
              // Two chips would cover the face on a phone; what is usual goes without saying.
              (label === PLACE_LABELS.lobby || label === PLACE_LABELS.booth) && "max-sm:sr-only",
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
