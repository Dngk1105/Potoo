import { shootersOfRound, type ShotRef, type StripDoc } from "@/modules/strip";

/** Client-observed wait after the local countdown, including the next session read. */
export function roundWaitMs(input: {
  doc: StripDoc;
  shots: ShotRef[];
  paths: string[];
  status: "running" | "done" | "cancelled";
  round: number;
  attempt: number;
  expectedAt: number;
  observedAt: number;
}): number | null {
  const { doc, shots, paths, status, round, attempt, expectedAt, observedAt } = input;
  if (status === "cancelled" || !Number.isFinite(expectedAt) || !Number.isFinite(observedAt))
    return null;
  if (observedAt < expectedAt) return null;
  const expected = shootersOfRound(doc, round);
  if (expected.length === 0) return null;
  const folder = `${round}-${attempt}`;
  const present = new Set(
    shots.flatMap((shot, index) => {
      const storedFolder = paths[index]?.split("/")[2];
      const matches = storedFolder === folder || (attempt === 1 && storedFolder === String(round));
      return shot.round === round && matches ? [shot.userId] : [];
    }),
  );
  if (!expected.every((id) => present.has(id))) return null;
  return observedAt - expectedAt;
}
