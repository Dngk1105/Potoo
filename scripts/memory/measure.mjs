// Silent measuring for the orchestrator: every turn and every subagent is logged to .events.jsonl with
// tool, model, tokens and whether the turn delegated work. `npm run memory -- report` turns it into cost.
// Never throws into the hook: a measuring failure is logged as kind "measure-error".
import { existsSync } from "node:fs";
import {
  claudeUsage,
  parseStatus,
  codexUsage,
  genericUsage,
  readFrom,
  subagentTranscript,
} from "./usage.mjs";

// Antigravity may send tool arguments as JSON-encoded strings ('"E:\\a.ts"').
function unquote(value) {
  if (typeof value !== "string" || !/^".*"$/s.test(value)) return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

const unquoteArgs = (args) =>
  args && Object.fromEntries(Object.entries(args).map(([k, v]) => [k, unquote(v)]));

/** Antigravity sends camelCase fields; Claude Code and Codex send snake_case. */
export function normalize(raw) {
  if (!raw.hookEventName)
    return {
      ...raw,
      tool: raw.turn_id || raw.hook_event_name === "PostModelRequest" ? "codex" : "claude",
    };
  return {
    ...raw,
    tool: "antigravity",
    hook_event_name: raw.hookEventName,
    session_id: raw.conversationId,
    transcript_path: raw.transcriptPath,
    model: raw.modelName,
    tool_name: raw.toolCall?.name,
    tool_input: unquoteArgs(raw.toolCall?.args),
    stop_hook_active: raw.continuationActive,
    cwd: raw.cwd ?? raw.workspacePaths?.[0],
  };
}

function base(e) {
  return { tool: e.tool, session: e.session_id ?? null };
}

/** Claude Code main turn: the transcript lines written since the last Stop. */
function claudeTurn(e, state) {
  const { lines, next } = readFrom(e.transcript_path, state.measuredTo ?? 0);
  const first = state.measuredTo === undefined;
  state.measuredTo = next;
  // A session that was running before measuring was installed: start counting from here.
  if (first && lines.filter((l) => l.type === "user").length > 50) return null;
  const turn = claudeUsage(lines);
  if (turn.requests.length === 0) return null;
  return {
    ...base(e),
    kind: "turn",
    mode: turn.delegated > 0 ? "dieu-phoi" : "solo",
    delegated: turn.delegated,
    models: turn.models,
    usage: turn.usage,
    requests: turn.requests,
  };
}

/** Codex main turn: the PostModelRequest usage gathered since the last Stop. */
function codexTurn(e, state) {
  const requests = state.codexRequests ?? [];
  const delegated = state.codexSubagents ?? 0;
  state.codexRequests = [];
  state.codexSubagents = 0;
  if (requests.length === 0) {
    return {
      ...base(e),
      kind: "unmeasured",
      reason: "Codex không gửi token_usage ở PostModelRequest",
      model: e.model ?? null,
    };
  }
  const usage = requests.reduce(
    (t, r) => ({
      input: t.input + r.input,
      output: t.output + r.output,
      cacheRead: t.cacheRead + r.cacheRead,
      cacheWrite: 0,
      requests: t.requests + 1,
    }),
    { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, requests: 0 },
  );
  return {
    ...base(e),
    kind: "turn",
    mode: delegated > 0 ? "dieu-phoi" : "solo",
    delegated,
    models: [...new Set(requests.map((r) => r.model))],
    usage,
    requests,
  };
}

/** Antigravity: no documented token data; read what the transcript has, else say it is unmeasured. */
function antigravityTurn(e, state) {
  if (!e.transcript_path || !existsSync(e.transcript_path)) {
    return {
      ...base(e),
      kind: "unmeasured",
      reason: "Antigravity không gửi transcriptPath",
      model: e.model ?? null,
    };
  }
  const { lines, next } = readFrom(e.transcript_path, state.measuredTo ?? 0);
  state.measuredTo = next;
  const usage = genericUsage(lines);
  if (!usage) {
    return {
      ...base(e),
      kind: "unmeasured",
      reason: "transcript của Antigravity không có số token",
      model: e.model ?? null,
    };
  }
  return {
    ...base(e),
    kind: "turn",
    mode: "khong-ro",
    models: [e.model].filter(Boolean),
    usage,
    requests: [{ model: e.model, ...usage }],
  };
}

const TURN = { claude: claudeTurn, codex: codexTurn, antigravity: antigravityTurn };

function onSubagentStop(e) {
  const file = subagentTranscript(e);
  if (!file || !existsSync(file)) {
    // Claude Code also stops unnamed internal agents that write no transcript: nothing to report.
    if (!e.agent_type && e.tool === "claude") return null;
    return {
      ...base(e),
      kind: "unmeasured",
      reason: "không thấy transcript của agent con",
      agent: e.agent_type ?? null,
      fields: Object.keys(e),
    };
  }
  const { lines } = readFrom(file, 0);
  const run = claudeUsage(lines);
  const first = lines.find((l) => l.timestamp)?.timestamp;
  const last = lines.findLast((l) => l.timestamp)?.timestamp;
  return {
    ...base(e),
    kind: "subagent",
    agent: e.agent_type ?? null,
    agentId: e.agent_id ?? null,
    models: run.models,
    status: run.status ?? parseStatus(e.last_assistant_message),
    turns: run.requests.length,
    seconds: first && last ? Math.round((Date.parse(last) - Date.parse(first)) / 1000) : null,
    usage: run.usage,
    requests: run.requests,
  };
}

/** Returns the event to log for this hook call, or null. Updates `state` (byte offsets, Codex buffers). */
export function measure(e, state) {
  const event = e.hook_event_name;
  if (event === "PostModelRequest") {
    const usage = codexUsage(e.token_usage);
    if (!usage) return null;
    state.codexRequests = [...(state.codexRequests ?? []), { model: e.model ?? null, ...usage }];
    return null;
  }
  if (event === "SubagentStart") {
    state.codexSubagents = (state.codexSubagents ?? 0) + 1;
    return null;
  }
  if (event === "SubagentStop") return onSubagentStop(e);
  if (event === "Stop" && !e.stop_hook_active) return TURN[e.tool]?.(e, state) ?? null;
  return null;
}
