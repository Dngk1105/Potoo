"use client";

import Link from "next/link";
import { Button } from "@/core/ui";
import { useRoom } from "../state/room-provider";
import { ParticipantTile } from "./participant-tile";

/** Small call strip shown over the gallery and studio of a room. Hidden where the call itself is. */
export function CallDock({ lobbyHref }: { lobbyHref: string }) {
  const { info, presence, userId, status } = useRoom();
  const place = presence[userId]?.place;
  if (status === "gone" || place === "lobby" || place === "booth") return null;

  return (
    <aside
      data-slot="call-dock"
      aria-label="Cuộc gọi của room"
      className="sticky bottom-0 z-30 border-t border-border bg-background"
    >
      <div className="mx-auto flex w-full max-w-6xl items-center gap-2 overflow-x-auto px-4 py-2 sm:px-6">
        {info.members.map((member) => (
          <ParticipantTile
            key={member.userId}
            userId={member.userId}
            compact
            className="w-28 shrink-0"
          />
        ))}
        <Button asChild variant="outline" className="ml-auto shrink-0">
          <Link href={lobbyHref}>Về lobby</Link>
        </Button>
      </div>
    </aside>
  );
}
