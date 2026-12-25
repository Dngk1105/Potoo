/** Above this for everyone together, waiting for the masks makes the picture stutter. */
const ROUND_MS = 120;
/** Back only when clearly faster, so that it does not flip to and fro. */
const ROUND_BACK_MS = 85;
/** Share of the time the model may work on a slow device: more than this and a phone gets hot. */
const MODEL_SHARE = 0.4;
/** The model would rest for very long after its slowest answers. */
const LONGEST_MS = 160;
/** How much one measure counts: one slow answer is not a slow device. */
const WEIGHT = 0.15;

export type Pace = {
  /** Time one mask takes, smoothed; null before the first. */
  costMs: number | null;
  /** The picture no longer waits for its mask. */
  free: boolean;
  /** When the model may be asked again. */
  nextAt: number;
  /** The first answer includes starting the model, which says nothing about the next ones. */
  started: boolean;
};

export const FIRST_PACE: Pace = { costMs: null, free: false, nextAt: 0, started: false };

/** After one answer that took `ms` until `now`. `skipped`: nothing moved, so the model did not run. */
export function paceAfter(
  pace: Pace,
  answer: { ms: number; now: number; people: number; skipped: boolean },
): Pace {
  const { now, people, skipped } = answer;
  const ms = Math.min(answer.ms, LONGEST_MS);
  const nextAt = now + ms * (1 / MODEL_SHARE - 1);
  if (skipped) return { ...pace, nextAt };
  if (!pace.started) return { ...pace, nextAt, started: true };
  const costMs = pace.costMs === null ? ms : pace.costMs + (ms - pace.costMs) * WEIGHT;
  const round = costMs * people;
  return { ...pace, costMs, free: round > (pace.free ? ROUND_BACK_MS : ROUND_MS), nextAt };
}

/** Whose turn it is: whoever was looked at longest ago. Null when there is nobody. */
export function nextTurn(lookedAt: ReadonlyMap<string, number>, ids: readonly string[]) {
  let turn: string | null = null;
  let oldest = Infinity;
  for (const id of ids) {
    const at = lookedAt.get(id) ?? -Infinity;
    if (turn === null || at < oldest) {
      turn = id;
      oldest = at;
    }
  }
  return turn;
}
