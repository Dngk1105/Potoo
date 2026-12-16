// Team telemetry: each person exports a slim copy of their local events to docs/memory/telemetry/<slug>.jsonl
// and commits it, so `memory report --md` can count the whole team. Pure functions here; I/O in memory.mjs.

// Kinds worth sharing. Hook decisions (deny, pass, context) stay local: they only matter on that machine.
const SHARED = new Set(["task", "turn", "subagent", "delegation", "unmeasured"]);
// Per-request rows and raw hook field lists are large and only needed to debug the hooks.
const DROPPED = new Set(["requests", "fields"]);

/** The fields of one event that go into the shared file, tagged with who logged it. */
export function slimEvent(event, who) {
  const kept = Object.entries(event).filter(([key]) => !DROPPED.has(key));
  return { ...Object.fromEntries(kept), who: event.who ?? who };
}

/** Same event seen twice (local file and an earlier export) gets the same key. */
export function eventKey(e) {
  return [e.t, e.kind, e.session ?? "", e.agentId ?? "", e.task_id ?? "", e.role ?? ""].join("|");
}

/** All events, each once, oldest first. */
export function mergeEvents(...lists) {
  const byKey = new Map();
  for (const event of lists.flat())
    if (!byKey.has(eventKey(event))) byKey.set(eventKey(event), event);
  return [...byKey.values()].toSorted((a, b) => String(a.t).localeCompare(String(b.t)));
}

/** The shared file after an export: what was there plus the local events not yet in it. */
export function exportEvents(local, existing, who) {
  const fresh = local.filter((e) => SHARED.has(e.kind)).map((e) => slimEvent(e, who));
  return mergeEvents(existing, fresh);
}
