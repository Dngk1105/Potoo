import { MAX_ROOM_MEMBERS, type StripMode } from "./types";

/** True when `memberCount` people can fill a frame of `slotCount` slots in `mode`. */
export function isFrameValid(slotCount: number, memberCount: number, mode: StripMode): boolean {
  if (!Number.isInteger(slotCount) || slotCount < 1) return false;
  if (!Number.isInteger(memberCount) || memberCount < 1 || memberCount > MAX_ROOM_MEMBERS) {
    return false;
  }
  return mode === "shared" ? true : slotCount % memberCount === 0;
}

/** Number of capture rounds a session needs. Throws on an invalid frame so callers cannot start one. */
export function roundCount(slotCount: number, memberCount: number, mode: StripMode): number {
  if (!isFrameValid(slotCount, memberCount, mode)) {
    throw new RangeError(
      `Frame of ${slotCount} slots does not fit ${memberCount} people (${mode})`,
    );
  }
  if (mode === "per-person") return slotCount / memberCount;
  // "shared" and "turns" have a round for every slot.
  return slotCount;
}

/** Frames from `slotCounts` that stay valid for the current room size. */
export function validFrames<T extends { slotCount: number }>(
  frames: readonly T[],
  memberCount: number,
  mode: StripMode,
): T[] {
  return frames.filter((frame) => isFrameValid(frame.slotCount, memberCount, mode));
}

/**
 * The valid frame closest in size to `slotCount`; on a tie the one with more slots.
 * Null when no frame fits `memberCount` people.
 */
export function nearestValidFrame<T extends { slotCount: number }>(
  frames: readonly T[],
  slotCount: number,
  memberCount: number,
  mode: StripMode,
): T | null {
  const fits = validFrames(frames, memberCount, mode);
  const best = fits.toSorted(
    (a, b) =>
      Math.abs(a.slotCount - slotCount) - Math.abs(b.slotCount - slotCount) ||
      b.slotCount - a.slotCount,
  );
  return best[0] ?? null;
}
