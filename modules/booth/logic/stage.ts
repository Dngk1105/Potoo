import { missingInRound, type ShotRef, type StripDoc } from "@/modules/strip";

/** A session as the server has it. */
export type BoothSession = {
  id: string;
  status: "running" | "done" | "cancelled";
  rounds: number;
  /** Who takes part; does not change during the session. */
  memberIds: string[];
  doc: StripDoc;
  shots: ShotRef[];
};

/** START_SHOT as this device received it. `shootAt` is on this device's clock. */
export type ShotCommand = { round: number; attempt: number; shootAt: number };

export type Stage =
  | { kind: "loading" }
  /** Nothing started yet in this round; the host's device starts it. */
  | { kind: "between"; round: number }
  | { kind: "pose"; round: number }
  | { kind: "countdown"; round: number; seconds: number }
  /** Photo taken, waiting for everyone's upload. */
  | { kind: "collecting"; round: number }
  /** Shots are missing and nothing is coming any more: the host takes the round again. */
  | { kind: "stuck"; round: number; missing: string[] }
  | { kind: "done" }
  | { kind: "cancelled" };

export const POSE_MS = 3000;
/** How long to wait for everyone's shot before calling the round failed. */
export const COLLECT_MS = 15_000;
/** A breath between rounds, so people see the photos land on the strip. */
export const BETWEEN_MS = 1500;

/** The first round that still misses a shot, or null when the strip is complete. */
export function currentRound(session: BoothSession): number | null {
  for (let round = 1; round <= session.rounds; round++)
    if (missingInRound(session.doc, round, session.shots).length > 0) return round;
  return null;
}

/** Where a started round is. */
function roundStage(
  command: ShotCommand,
  missing: string[],
  countdownSeconds: number,
  now: number,
): Stage {
  const { round, shootAt } = command;
  const left = shootAt - now;
  if (left > countdownSeconds * 1000) return { kind: "pose", round };
  if (left > 0) return { kind: "countdown", round, seconds: Math.ceil(left / 1000) };
  if (left > -COLLECT_MS) return { kind: "collecting", round };
  return { kind: "stuck", round, missing };
}

export type StageInput = {
  session: BoothSession | null;
  command: ShotCommand | null;
  /** The round the host's device could not start. */
  failedRound: number | null;
  countdownSeconds: number;
  now: number;
};

export function stageOf(input: StageInput): Stage {
  const { session, command, failedRound, countdownSeconds, now } = input;
  if (!session) return { kind: "loading" };
  if (session.status !== "running") return { kind: session.status };
  const round = currentRound(session);
  // All shots are in; the server is finishing the strip.
  if (round === null) return { kind: "collecting", round: session.rounds };

  const missing = missingInRound(session.doc, round, session.shots);
  if (failedRound === round) return { kind: "stuck", round, missing };
  if (command?.round !== round) return { kind: "between", round };
  return roundStage(command, missing, countdownSeconds, now);
}
