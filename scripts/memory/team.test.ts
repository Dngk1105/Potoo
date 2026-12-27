import { describe, expect, it } from "vitest";
import { exportEvents, mergeEvents, slimEvent } from "./team.mjs";

const turn = {
  t: "2026-12-16T10:00:00.000Z",
  kind: "turn",
  tool: "claude",
  session: "s1",
  requests: [{ model: "opus", input: 1 }],
};
const task = { t: "2026-12-16T09:00:00.000Z", kind: "task", task_id: "a", role: "builder" };
const deny = { t: "2026-12-16T11:00:00.000Z", kind: "deny", tool: "Edit" };

describe("slimEvent", () => {
  it("drops per-request rows and tags the person", () => {
    expect(slimEvent(turn, "dung")).toEqual({
      t: turn.t,
      kind: "turn",
      tool: "claude",
      session: "s1",
      who: "dung",
    });
  });

  it("keeps the person an event already has", () => {
    expect(slimEvent({ ...task, who: "quan" }, "dung").who).toBe("quan");
  });
});

describe("mergeEvents", () => {
  it("keeps each event once, oldest first", () => {
    expect(mergeEvents([turn, task], [task]).map((e) => e.kind)).toEqual(["task", "turn"]);
  });
});

describe("exportEvents", () => {
  it("adds only shared kinds that are not in the file yet", () => {
    const existing = [slimEvent(task, "dung")];
    const after = exportEvents([task, turn, deny], existing, "dung");
    expect(after.map((e) => e.kind)).toEqual(["task", "turn"]);
    expect(exportEvents([task, turn, deny], after, "dung")).toHaveLength(2);
  });
});
