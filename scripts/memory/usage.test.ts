import { describe, expect, it } from "vitest";
import { measure, normalize } from "./measure.mjs";
import {
  claudeUsage,
  codexUsage,
  delegationRows,
  genericUsage,
  parseStatus,
  priceOf,
  requestCost,
  usageReport,
} from "./usage.mjs";

const PRICES = {
  models: [
    { match: "opus", input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
    {
      match: "haiku",
      input: 0.1,
      output: 0.5,
      cacheRead: 0.01,
      cacheWrite: 0.125,
      tierAbove: 100000,
      tier: { input: 0.5, output: 2.5, cacheRead: 0.05, cacheWrite: 0.625 },
    },
  ],
};

function assistant(id: string, model: string, usage: object, content: unknown[] = []) {
  return { type: "assistant", uuid: id, message: { id, model, usage, content } };
}

describe("claudeUsage", () => {
  it("counts a streamed message once and sums distinct messages", () => {
    const usage = { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 100 };
    const run = claudeUsage([
      assistant("m1", "claude-haiku-5-5", usage),
      assistant("m1", "claude-haiku-5-5", usage),
      assistant("m2", "claude-haiku-5-5", { input_tokens: 1, output_tokens: 1 }),
    ]);
    expect(run.usage).toEqual({ input: 11, output: 6, cacheRead: 100, cacheWrite: 0, requests: 2 });
    expect(run.models).toEqual(["claude-haiku-5-5"]);
  });

  it("marks delegation and reads the worker status from the last text", () => {
    const run = claudeUsage([
      assistant("m1", "claude-opus-5-5", { input_tokens: 1, output_tokens: 1 }, [
        { type: "tool_use", name: "Agent", input: {} },
      ]),
      assistant("m2", "claude-opus-5-5", { input_tokens: 1, output_tokens: 1 }, [
        { type: "text", text: "Trạng thái: bo-cuoc\nFile đã sửa: none" },
      ]),
    ]);
    expect(run.delegated).toBe(1);
    expect(run.status).toBe("bo-cuoc");
  });

  it("skips synthetic messages and non-assistant lines", () => {
    const run = claudeUsage([
      { type: "user", message: { content: "hi" } },
      assistant("s", "<synthetic>", { input_tokens: 9, output_tokens: 9 }),
    ]);
    expect(run.usage.requests).toBe(0);
  });
});

describe("parseStatus", () => {
  it.each([
    ["Trạng thái: xong", "xong"],
    ["**Trạng thái:** test-sai", "test-sai"],
    ["Trạng thái: maybe", null],
    ["nothing here", null],
    [undefined, null],
  ])("%s -> %s", (text, expected) => expect(parseStatus(text)).toBe(expected));
});

describe("codexUsage and genericUsage", () => {
  it("splits cached input out of Codex input tokens", () => {
    expect(codexUsage({ input_tokens: 100, cached_input_tokens: 30, output_tokens: 7 })).toEqual({
      input: 70,
      output: 7,
      cacheRead: 30,
      cacheWrite: 0,
    });
    expect(codexUsage(null)).toBeNull();
  });

  it("finds usage-like fields anywhere, or returns null", () => {
    expect(genericUsage([{ a: { usage: { inputTokens: 4, outputTokens: 2 } } }])?.input).toBe(4);
    expect(genericUsage([{ text: "no numbers" }])).toBeNull();
  });
});

describe("cost", () => {
  it("prices by model id and switches Haiku to the long-prompt tier above 100K", () => {
    const haiku = priceOf(PRICES, "claude-haiku-5-5");
    const short = { input: 1_000_000, output: 0, cacheRead: 0, cacheWrite: 0 };
    expect(requestCost(haiku, { ...short, input: 100_000 })).toBeCloseTo(0.01);
    expect(requestCost(haiku, { ...short, input: 100_001 })).toBeCloseTo(0.0500005);
    expect(priceOf(PRICES, "gpt-6-luna")).toBeNull();
  });

  it("groups turns and subagents and flags unmeasured tools", () => {
    const opus = {
      model: "claude-opus-5-5",
      input: 1_000_000,
      output: 0,
      cacheRead: 0,
      cacheWrite: 0,
    };
    const report = usageReport(
      [
        {
          kind: "turn",
          tool: "claude",
          mode: "solo",
          models: ["claude-opus-5-5"],
          usage: opus,
          requests: [opus],
        },
        {
          kind: "subagent",
          agent: "worker-ui",
          models: ["gpt-6-luna"],
          status: "xong",
          seconds: 9,
          usage: { ...opus, model: "gpt-6-luna" },
          requests: [{ ...opus, model: "gpt-6-luna" }],
        },
        { kind: "unmeasured", tool: "antigravity", reason: "no tokens" },
      ],
      PRICES,
    );
    expect(report.turns[0]).toMatchObject({
      key: "claude / solo / claude-opus-5-5",
      count: 1,
      cost: 4,
    });
    expect(report.subagents[0]).toMatchObject({ cost: null, seconds: 9, status: { xong: 1 } });
    expect(report.unmeasured).toEqual([["antigravity: no tokens", 1]]);
  });
});

describe("normalize", () => {
  it("tells the three tools apart", () => {
    expect(normalize({ hook_event_name: "Stop" }).tool).toBe("claude");
    expect(normalize({ hook_event_name: "Stop", turn_id: "t" }).tool).toBe("codex");
    const antigravity = normalize({
      hookEventName: "Stop",
      conversationId: "c",
      transcriptPath: "/t.jsonl",
    });
    expect(antigravity).toMatchObject({
      tool: "antigravity",
      hook_event_name: "Stop",
      session_id: "c",
      transcript_path: "/t.jsonl",
    });
  });
});

describe("hidden agents and delegation", () => {
  const stop = { hook_event_name: "SubagentStop", tool: "claude" };

  it("ignores an unnamed agent without a transcript, not a named one", () => {
    expect(measure({ ...stop, agent_type: "" }, {})).toBeNull();
    expect(measure({ ...stop, agent_type: "scout" }, {})?.kind).toBe("unmeasured");
  });

  it("drops old hidden entries and counts tasks from subagent events", () => {
    const events = [
      { kind: "unmeasured", tool: "claude", agent: "", reason: "r" },
      { kind: "subagent", agent: "worker-ui", status: "xong" },
      { kind: "subagent", agent: "scout", status: null },
      { kind: "delegation", mucRa: "1", trangThai: "xong" },
    ];
    expect(usageReport(events, PRICES).unmeasured).toEqual([]);
    expect(Object.fromEntries(delegationRows(events))).toMatchObject({
      "việc giao": 2,
      "việc giao xong": 1,
      "việc giao ghi tay": 1,
      "việc rà mức 1": 1,
    });
  });
});
