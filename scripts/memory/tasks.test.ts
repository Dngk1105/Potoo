import { describe, expect, it } from "vitest";
import { gitStats, markdownReport, suppressionStats, taskEvent, taskStats } from "./tasks.mjs";

const NOW = new Date("2026-12-16T10:00:00.000Z");
const BASE = { check: "pass", task: "t1", tier: "1", tool: "claude" };

function step(task: string, minute: number, extra: Record<string, unknown>) {
  return {
    ...taskEvent({ ...BASE, task }, new Date(NOW.getTime() + minute * 60_000)),
    ...extra,
  };
}

describe("taskEvent", () => {
  it("builds one task event with defaults", () => {
    expect(taskEvent({ ...BASE, files: "a.ts,b.ts" }, NOW)).toEqual({
      t: "2026-12-16T10:00:00.000Z",
      kind: "task",
      task_id: "t1",
      tool: "claude",
      tier: 1,
      role: "builder",
      check_pass: true,
      model: null,
      files: ["a.ts", "b.ts"],
    });
  });

  it("names every missing option", () => {
    expect(() => taskEvent({ task: "t1" })).toThrow("--tool, --tier, --check");
  });

  it.each([
    [{ tool: "gemini" }, "--tool"],
    [{ tier: "4" }, "--tier"],
    [{ check: "ok" }, "--check"],
    [{ role: "boss" }, "--role"],
  ])("rejects a bad value %o", (bad, flag) => {
    expect(() => taskEvent({ ...BASE, ...bad })).toThrow(flag);
  });
});

describe("taskStats", () => {
  it("counts first pass, rework and reviewer coverage per task", () => {
    const events = [
      step("a", 0, { check_pass: false, tier: 2 }),
      step("a", 1, { check_pass: true, tier: 2 }),
      step("a", 2, { role: "reviewer", tier: 2 }),
      step("b", 0, { tier: 1 }),
      step("c", 0, { tier: 3, tool: "antigravity" }),
      { kind: "turn", t: NOW.toISOString(), tool: "claude" },
    ];
    expect(taskStats(events)).toEqual({
      total: 3,
      firstPass: 2,
      rework: 1,
      byTier: [
        [1, 1],
        [2, 1],
        [3, 1],
      ],
      byTool: [
        ["claude", 2],
        ["antigravity", 1],
      ],
      risky: 2,
      riskyReviewed: 1,
    });
  });
});

describe("gitStats", () => {
  it("groups commits by type and author", () => {
    const stats = gitStats([
      "a1|An|2026-12-16|fix(ui): button",
      "a2|Binh|2026-12-15|feat: lobby",
      "a3|An|2026-12-14|Merge branch 'dev'",
      'a4|An|2026-12-13|Revert "feat: lobby"',
      "",
    ]);
    expect(stats).toMatchObject({
      total: 4,
      from: "2026-12-13",
      to: "2026-12-16",
      fixes: 1,
      reverts: 1,
    });
    expect(stats.byAuthor).toEqual([
      ["An", 3],
      ["Binh", 1],
    ]);
  });
});

describe("suppressionStats", () => {
  it("sums counts per rule across files", () => {
    const json = JSON.stringify({
      "a.ts": { "max-lines": { count: 1 }, x: { count: 2 } },
      "b.ts": { x: { count: 3 } },
    });
    expect(suppressionStats(json)).toEqual({
      total: 6,
      top: [
        ["x", 5],
        ["max-lines", 1],
      ],
    });
  });
});

describe("markdownReport", () => {
  it("says which data is missing instead of guessing", () => {
    const report = markdownReport({
      events: [],
      generatedAt: "2026-12-16 10:00",
      git: gitStats([]),
      suppressionHistory: [],
      suppressions: { total: 0, top: [] },
    });
    expect(report).toContain("Chưa có telemetry: chưa ai ghi");
    expect(report).toContain("Chưa có dữ liệu git.");
    expect(report).toContain("Chưa có telemetry từ: claude, codex, antigravity.");
  });
});
