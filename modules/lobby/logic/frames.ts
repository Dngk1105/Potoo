import { nearestValidFrame, type StripMode } from "@/modules/strip";
import type { Frame, Theme } from "@/modules/theme";

/** The theme's frames first. Frames made for other themes are left out. */
export function framesFor(
  frames: readonly Frame[],
  theme: Theme | null,
  themes: readonly Theme[],
): Frame[] {
  const own = theme?.manifest.frames ?? [];
  const themed = new Set(themes.flatMap(({ manifest }) => manifest.frames));
  const choices = frames.filter(({ canChoose }) => canChoose);
  return [
    ...choices.filter(({ id }) => own.includes(id)),
    ...choices.filter(({ id }) => !themed.has(id)),
  ];
}

/** Suits one, two or four people. */
const USUAL_SLOTS = 4;

/** What a new room starts with: not somebody's upload, and as close to four slots as fits. */
export function defaultFrame(
  frames: readonly Frame[],
  memberCount: number,
  mode: StripMode,
): Frame | null {
  const sized = frames
    .filter(({ isPublic }) => isPublic)
    .map((frame) => ({ ...frame, slotCount: frame.manifest.slots.length }));
  const found = nearestValidFrame(sized, USUAL_SLOTS, memberCount, mode);
  return frames.find(({ id }) => id === found?.id) ?? null;
}

type Slotted = Frame & { slotCount: number };

/** The frame the host can pick that fits `memberCount` people and is closest to the current one. */
export function suggestFrame(
  choices: readonly Frame[],
  current: Frame,
  memberCount: number,
  mode: StripMode,
): Frame | null {
  const sized: Slotted[] = choices.map((frame) => ({
    ...frame,
    slotCount: frame.manifest.slots.length,
  }));
  const found = nearestValidFrame(sized, current.manifest.slots.length, memberCount, mode);
  return choices.find(({ id }) => id === found?.id) ?? null;
}
