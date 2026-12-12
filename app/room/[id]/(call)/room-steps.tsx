"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import { RoomStepBar } from "@/core/ui";
import { useRoom } from "@/modules/room";

/** On top of the lobby and the booth. The booth shows the strip once its session is no longer running. */
export function RoomSteps() {
  const segment = useSelectedLayoutSegment();
  const { info, isHost, userId } = useRoom();
  if (segment === "lobby") return <RoomStepBar isHost={isHost} step="lobby" />;
  if (segment !== "booth") return null;
  const taking = info.session?.memberIds.includes(userId) ?? false;
  return <RoomStepBar isHost={isHost} step={taking ? "capture" : "result"} />;
}
