import type { RoomPlace, RoomPresence } from "@/core/contracts";

/** Nothing heard from this person yet. */
export const UNKNOWN_PRESENCE: RoomPresence = { place: "lobby", readyVersion: null };

/** Only the lobby keeps a READY: opening the gallery or the studio drops it. */
export function moveTo(presence: RoomPresence, place: RoomPlace): RoomPresence {
  if (presence.place === place) return presence;
  return { ...presence, place, readyVersion: null };
}

export function withReady(
  presence: RoomPresence,
  ready: boolean,
  boothVersion: number,
): RoomPresence {
  const readyVersion = ready && presence.place === "lobby" ? boothVersion : null;
  return { ...presence, readyVersion };
}

/**
 * "Chụp tiếp" at the end of a session: the same field as READY, but kept in the booth. It is void
 * for a new booth version, and moving away drops it like READY.
 */
export function withAgain(
  presence: RoomPresence,
  again: boolean,
  boothVersion: number,
): RoomPresence {
  const readyVersion = again && presence.place === "booth" ? boothVersion : null;
  return { ...presence, readyVersion };
}

export function wantsAgain(presence: RoomPresence | undefined, boothVersion: number): boolean {
  return presence?.place === "booth" && presence.readyVersion === boothVersion;
}

/** A READY given to an earlier frame, mode or theme does not count. */
export function isReady(presence: RoomPresence | undefined, boothVersion: number): boolean {
  return presence?.place === "lobby" && presence.readyVersion === boothVersion;
}
