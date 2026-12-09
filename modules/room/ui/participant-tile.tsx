"use client";

import * as React from "react";
import type { RoomPlace } from "@/core/contracts";
import { Badge, cn, getUserInitials } from "@/core/ui";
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
  const { presence, online, info } = useRoom();
  if (!online.has(userId)) return { ready: false, label: "Mất kết nối" };
  const current = presence[userId] ?? UNKNOWN_PRESENCE;
  const ready = isReady(current, info.boothVersion);
  return { ready, label: ready ? "READY" : PLACE_LABELS[current.place] };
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
        "relative aspect-video overflow-hidden rounded-lg border border-border bg-muted",
        className,
      )}
    >
      <div className="absolute inset-0 flex items-center justify-center font-display font-semibold text-muted-foreground">
        {getUserInitials(name)}
      </div>
      <VideoSlot userId={userId} />
      {compact ? null : (
        <div className="absolute inset-x-2 bottom-2 flex flex-wrap items-center gap-1.5">
          <Badge variant="secondary">
            {name}
            {userId === room.userId ? " (bạn)" : ""}
          </Badge>
          <Badge variant={ready ? "default" : "secondary"} data-slot="participant-status">
            {label}
          </Badge>
          {userId === room.info.hostId ? <Badge variant="secondary">Host</Badge> : null}
        </div>
      )}
    </div>
  );
}
