// Token usage and cost for the measuring hooks (see photobooth-orchestrate skill, section 8).
// Reads transcripts and hook inputs of Claude Code, Codex and Antigravity. Pure functions: hook.mjs does the I/O.
import { readFileSync } from "node:fs";
import path from "node:path";

export const EMPTY_USAGE = Object.freeze({
  input: 0,
  output: 0,
  cacheRead: 0,
  cacheWrite: 0,
  requests: 0,
});

const DELEGATE_TOOLS = new Set(["Agent", "Task", "spawn_agent", "invoke_subagent"]);
const STATUSES = new Set(["xong", "bo-cuoc", "test-sai"]);

/** The worker report line "Trạng thái: xong | bo-cuoc | test-sai" (see photobooth-orchestrate skill). */
export function parseStatus(text) {
  const at = String(text ?? "").lastIndexOf("Trạng thái:");
  if (at < 0) return null;
  const rest = text
    .slice(at + "Trạng thái:".length)
    .replaceAll("*", " ")
    .trim();
  // The report may arrive JSON-encoded (a tool input), so stop at the first non-word character.
  const word = /^[a-z-]+/.exec(rest)?.[0];
  return STATUSES.has(word) ? word : null;
}

function add(total, usage) {
  return {
    input: total.input + (usage.input ?? 0),
    output: total.output + (usage.output ?? 0),
    cacheRead: total.cacheRead + (usage.cacheRead ?? 0),
    cacheWrite: total.cacheWrite + (usage.cacheWrite ?? 0),
    requests: total.requests + (usage.requests ?? 1),
  };
}

function parseLines(text) {
  const out = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    try {
      out.push(JSON.parse(line));
    } catch {
      // A line still being written: skip it.
    }
  }
  return out;
}

function partText(c) {
  if (c.type === "text") return c.text;
  if (c.type === "tool_use") return JSON.stringify(c.input ?? {});
  return "";
}

function textOf(content) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.map(partText).join("\n");
}

/**
 * Claude Code transcript lines (main session or one subagent). Streaming repeats a message id with the
 * same usage, so each id counts once.
 */
export function claudeUsage(lines) {
  const byId = new Map();
  let delegated = 0;
  let lastText = "";
  const models = new Set();
  for (const line of lines) {
    const message = line.message;
    if (line.type !== "assistant" || !message) continue;
    const content = Array.isArray(message.content) ? message.content : [];
    delegated += content.filter((c) => c.type === "tool_use" && DELEGATE_TOOLS.has(c.name)).length;
    const text = textOf(message.content);
    if (text.trim()) lastText = text;
    if (!message.usage || message.model === "<synthetic>") continue;
    if (message.model) models.add(message.model);
    const u = message.usage;
    byId.set(message.id ?? line.uuid, {
      model: message.model,
      input: u.input_tokens ?? 0,
      output: u.output_tokens ?? 0,
      cacheRead: u.cache_read_input_tokens ?? 0,
      cacheWrite: u.cache_creation_input_tokens ?? 0,
    });
  }
  const requests = [...byId.values()];
  const usage = requests.reduce((t, r) => add(t, r), EMPTY_USAGE);
  return {
    usage,
    requests,
    models: [...models],
    delegated,
    status: parseStatus(lastText),
  };
}

/** Reads a transcript from a byte offset, so each turn counts only its own lines. */
export function readFrom(file, offset = 0) {
  const buffer = readFileSync(file);
  const start = offset <= buffer.length ? offset : 0;
  const text = buffer.subarray(start).toString("utf8");
  // Keep a half-written last line for the next read.
  const end = text.lastIndexOf("\n") + 1;
  return {
    lines: parseLines(text.slice(0, end)),
    next: start + Buffer.byteLength(text.slice(0, end)),
  };
}

/** Subagent transcript of Claude Code: given, or next to the main transcript. */
export function subagentTranscript(e) {
  if (e.agent_transcript_path) return e.agent_transcript_path;
  if (!e.transcript_path || !e.agent_id) return null;
  const dir = e.transcript_path.replace(/\.jsonl$/, "");
  return path.join(dir, "subagents", `agent-${e.agent_id}.jsonl`);
}

/** Codex PostModelRequest: `token_usage` when the service returned it, else null. */
export function codexUsage(tokenUsage) {
  if (!tokenUsage || typeof tokenUsage !== "object") return null;
  const cached =
    tokenUsage.cached_input_tokens ?? tokenUsage.input_tokens_details?.cached_tokens ?? 0;
  return {
    input: Math.max(0, (tokenUsage.input_tokens ?? 0) - cached),
    output: tokenUsage.output_tokens ?? 0,
    cacheRead: cached,
    cacheWrite: 0,
  };
}

/**
 * Antigravity documents no token data. Look for usage-like fields in its transcript; none found means the
 * turn is logged as unmeasured, so the report tells the member to fix it.
 */
export function genericUsage(lines) {
  let usage = EMPTY_USAGE;
  let found = false;
  const visit = (node) => {
    if (!node || typeof node !== "object") return;
    const input = node.input_tokens ?? node.inputTokens ?? node.promptTokenCount;
    const output = node.output_tokens ?? node.outputTokens ?? node.candidatesTokenCount;
    if (typeof input === "number" && typeof output === "number") {
      found = true;
      usage = add(usage, { input, output, cacheRead: node.cachedContentTokenCount ?? 0 });
      return;
    }
    for (const value of Object.values(node)) visit(value);
  };
  for (const line of lines) visit(line);
  return found ? usage : null;
}

// ---------- Cost ----------

/** Price row for a model id: the first `match` the id contains. */
export function priceOf(prices, model) {
  const id = String(model ?? "").toLowerCase();
  return prices.models.find((p) => id.includes(p.match)) ?? null;
}

/** USD for one request, with the long-prompt tier when the prompt passes `tierAbove`. */
export function requestCost(price, usage) {
  if (!price) return null;
  const prompt = usage.input + usage.cacheRead + usage.cacheWrite;
  const rate = price.tierAbove && prompt > price.tierAbove ? price.tier : price;
  const perToken = (field) => (rate[field] ?? price[field] ?? 0) / 1e6;
  return (
    usage.input * perToken("input") +
    usage.output * perToken("output") +
    usage.cacheRead * perToken("cacheRead") +
    usage.cacheWrite * perToken("cacheWrite")
  );
}

/** USD for a list of requests; null when any model has no price. */
export function costOf(prices, requests) {
  let total = 0;
  for (const r of requests) {
    const cost = requestCost(priceOf(prices, r.model), r);
    if (cost === null) return null;
    total += cost;
  }
  return total;
}

// ---------- Report ----------

function bump(map, key, event, prices) {
  const row = map.get(key) ?? {
    count: 0,
    usage: EMPTY_USAGE,
    cost: 0,
    priced: true,
    seconds: 0,
    status: {},
  };
  row.count += 1;
  row.usage = add(row.usage, { ...event.usage, requests: event.usage?.requests ?? 0 });
  const cost = costOf(prices, event.requests ?? []);
  if (cost === null) row.priced = false;
  else row.cost += cost;
  row.seconds += event.seconds ?? 0;
  if (event.status) row.status[event.status] = (row.status[event.status] ?? 0) + 1;
  map.set(key, row);
}

/** Unnamed Claude agents logged before measure.mjs skipped them. */
function isHiddenAgent(e) {
  return e.kind === "unmeasured" && e.tool === "claude" && e.agent === "";
}

/**
 * Delegated tasks come from the hook (one per subagent run). Review levels exist only in the
 * `memory event` entries the orchestrator types. Those entries are also counted on their own row,
 * because a tool without a SubagentStop hook (Antigravity) has no other record.
 */
export function delegationRows(events) {
  const runs = events.filter((e) => e.kind === "subagent" || (e.kind === "unmeasured" && e.agent));
  const byStatus = (value) => runs.filter((e) => e.status === value).length;
  const typed = events.filter((e) => e.kind === "delegation");
  const byLevel = (value) => typed.filter((e) => e.mucRa === value).length;
  return [
    ["việc giao", runs.length],
    ["việc giao xong", byStatus("xong")],
    ["việc giao bỏ cuộc", byStatus("bo-cuoc")],
    ["việc giao báo test sai", byStatus("test-sai")],
    ["việc giao ghi tay", typed.length],
    ["việc rà mức 1", byLevel("1")],
    ["việc rà mức 2", byLevel("2")],
  ];
}

/**
 * Rows for `memory report`: main turns by tool and mode (solo or dieu-phoi), subagents by role and model,
 * and turns that could not be measured. Cost is null when a model has no price in prices.json.
 */
export function usageReport(events, prices) {
  const turns = new Map();
  const subagents = new Map();
  const unmeasured = new Map();
  for (const e of events.filter((x) => !isHiddenAgent(x))) {
    if (e.kind === "turn")
      bump(turns, `${e.tool} / ${e.mode} / ${(e.models ?? []).join("+")}`, e, prices);
    if (e.kind === "subagent")
      bump(subagents, `${e.agent ?? "?"} / ${(e.models ?? []).join("+")}`, e, prices);
    if (e.kind === "unmeasured") {
      const key = `${e.tool}: ${e.reason}`;
      unmeasured.set(key, (unmeasured.get(key) ?? 0) + 1);
    }
  }
  const view = (map) =>
    [...map.entries()].map(([key, r]) => ({
      key,
      count: r.count,
      tokens: r.usage.input + r.usage.output + r.usage.cacheRead + r.usage.cacheWrite,
      output: r.usage.output,
      cost: r.priced ? Math.round(r.cost * 10000) / 10000 : null,
      seconds: r.seconds,
      status: r.status,
    }));
  return { turns: view(turns), subagents: view(subagents), unmeasured: [...unmeasured.entries()] };
}
