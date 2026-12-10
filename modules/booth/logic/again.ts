import type { RoomPresence } from "@/core/contracts";
import { isReady, wantsAgain, type RoomMember } from "@/modules/room";

/**
 * Who still has to say yes to another session. A person in the booth says it with "Chụp tiếp"; one
 * who went back to the lobby (or joined late) says it with READY.
 */
export function waitingForAgain(
  members: readonly RoomMember[],
  online: ReadonlySet<string>,
  presence: Readonly<Record<string, RoomPresence>>,
  boothVersion: number,
): RoomMember[] {
  return members.filter(({ userId }) => {
    const here = presence[userId];
    return !online.has(userId) || !(wantsAgain(here, boothVersion) || isReady(here, boothVersion));
  });
}

/** Another session is allowed unless `maxSessions` has been reached. */
export function canShootAgain(finishedSessions: number, maxSessions: number | null): boolean {
  return maxSessions === null || finishedSessions < maxSessions;
}
