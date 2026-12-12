"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button, cn } from "@/core/ui";
import { useRoom } from "../state/room-provider";
import { DeviceButtons } from "./device-buttons";
import { ParticipantTile } from "./participant-tile";

/** Small call strip shown over the gallery and studio of a room. Hidden where the call itself is. */
export function CallDock({ lobbyHref }: { lobbyHref: string }) {
  const { info, presence, userId, status, devices, toggleDevice } = useRoom();
  const t = useTranslations("room.callDock");
  const place = presence[userId]?.place;
  if (status === "gone" || place === "lobby" || place === "booth") return null;

  return (
    <aside
      data-slot="call-dock"
      aria-label={t("label")}
      className="sticky bottom-0 z-30 border-t border-border bg-background"
    >
      <div className="mx-auto flex w-full max-w-6xl items-center gap-2 px-4 py-2 sm:px-6">
        <div
          className={cn(
            "flex min-w-0 flex-1 gap-2 overflow-x-auto",
            // The studio needs a phone's whole height.
            place === "studio" && "max-sm:hidden",
          )}
        >
          {info.members.map((member) => (
            <ParticipantTile
              key={member.userId}
              userId={member.userId}
              compact
              className="w-28 shrink-0"
            />
          ))}
        </div>
        <DeviceButtons status={devices} onToggle={toggleDevice} />
        <Button asChild variant="outline" className="ml-auto shrink-0">
          <Link href={lobbyHref}>{t("lobby")}</Link>
        </Button>
      </div>
    </aside>
  );
}
