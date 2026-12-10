const TONES = [
  "bg-person-1 text-person-1-ink",
  "bg-person-2 text-person-2-ink",
  "bg-person-3 text-person-3-ink",
  "bg-person-4 text-person-4-ink",
] as const;

const FILLS = [
  { box: "fill-person-1", ink: "fill-person-1-ink" },
  { box: "fill-person-2", ink: "fill-person-2-ink" },
  { box: "fill-person-3", ink: "fill-person-3-ink" },
  { box: "fill-person-4", ink: "fill-person-4-ink" },
] as const;

const seatOf = (members: readonly { userId: string }[], userId: string) =>
  Math.max(
    members.findIndex((member) => member.userId === userId),
    0,
  ) % TONES.length;

/** Everyone in the room has a color, the same on every screen: by who came first. */
export function personTone(members: readonly { userId: string }[], userId: string): string {
  return TONES[seatOf(members, userId)]!;
}

/** The same color inside a drawing. */
export function personFill(members: readonly { userId: string }[], userId: string) {
  return FILLS[seatOf(members, userId)]!;
}
