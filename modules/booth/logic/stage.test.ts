import { describe, expect, test } from "vitest";
import { createDraft, type ShotRef } from "@/modules/strip";
import { COLLECT_MS, currentRound, stageOf, type BoothSession, type StageInput } from "./stage";

const members = ["a", "b"];
const frame = {
  version: 1 as const,
  width: 100,
  height: 100,
  overlay: "",
  slots: Array.from({ length: 4 }, () => ({ x: 0, y: 0, width: 10, height: 10, radius: 0 })),
};
const session = (shots: ShotRef[] = [], change: Partial<BoothSession> = {}): BoothSession => ({
  id: "s",
  status: "running",
  rounds: 2,
  memberIds: members,
  doc: createDraft(frame, members),
  shots,
  ...change,
});
const shot = (round: number, userId: string): ShotRef => ({ round, userId });
const round1 = [shot(1, "a"), shot(1, "b")];
const everyShot = [...round1, shot(2, "a"), shot(2, "b")];
const at = (change: Partial<StageInput>) =>
  stageOf({
    session: session(),
    command: null,
    failedRound: null,
    countdownSeconds: 3,
    now: 1000,
    ...change,
  });
const command = { round: 1, attempt: 1, shootAt: 10_000 };
const tooLate = 10_000 + COLLECT_MS;

test("currentRound moves on only when everyone's shot is in", () => {
  expect(currentRound(session())).toBe(1);
  expect(currentRound(session([shot(1, "a")]))).toBe(1);
  expect(currentRound(session(round1))).toBe(2);
  expect(currentRound(session(everyShot))).toBeNull();
});

describe("stageOf", () => {
  test("one round from start to finish", () => {
    expect(at({ session: null })).toEqual({ kind: "loading" });
    expect(at({})).toEqual({ kind: "between", round: 1 });
    expect(at({ command })).toEqual({ kind: "pose", round: 1 });
    expect(at({ command, now: 7000 })).toEqual({ kind: "countdown", round: 1, seconds: 3 });
    expect(at({ command, now: 9999 })).toEqual({ kind: "countdown", round: 1, seconds: 1 });
    expect(at({ command, now: 10_000 })).toEqual({ kind: "collecting", round: 1 });
    const complete = session(round1);
    expect(at({ command, session: complete })).toEqual({ kind: "between", round: 2 });
  });

  test("a shot that never comes", () => {
    const stage = at({ command, now: tooLate, session: session([shot(1, "a")]) });
    expect(stage).toEqual({ kind: "stuck", round: 1, missing: ["b"] });
  });

  test("a late shot still completes the round", () => {
    const stage = at({ command, now: tooLate, session: session(round1) });
    expect(stage).toEqual({ kind: "between", round: 2 });
  });

  test("the host could not start the round", () => {
    expect(at({ failedRound: 1 })).toEqual({ kind: "stuck", round: 1, missing: ["a", "b"] });
    expect(at({ failedRound: 1, session: session(round1) }).kind).toBe("between");
  });

  test("the server ends it", () => {
    expect(at({ session: session([], { status: "cancelled" }) })).toEqual({ kind: "cancelled" });
    expect(at({ session: session([], { status: "done" }) })).toEqual({ kind: "done" });
  });

  test("all shots in, strip not there yet", () => {
    expect(at({ session: session(everyShot) })).toEqual({ kind: "collecting", round: 2 });
  });
});
