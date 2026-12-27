// One hook for Claude Code, Codex and Antigravity: shows the decisions of a file before an agent edits it.
//   PreToolUse on an edit: a `cung` rule refuses the edit until the agent has read the decision and the
//     first refusal is at least 2 s old, so edits sent in the same batch are refused too. A `mem` rule or a
//     proposal is only shown, once per session.
//   PostToolUse on a read: notes which decisions the agent has read (Read of the file, or `memory` output).
//   SessionStart after a compaction: forgets what was shown, so the rules are shown again.
//   Stop, SubagentStop, PostModelRequest: logs tokens per turn and per subagent (measure.mjs).
//   Stop: once per session, reminds the agent to record a decision it may have missed.
//   PreToolUse on a shell command: refuses commands that skip git hooks (--no-verify, LEFTHOOK=0).
//   A worker subagent (agent_type worker*) may not edit test files: a higher model fixes tests.
// A broken hook lets the edit through with a warning: it must not stop the work.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  EVENTS_FILE,
  ID_RE,
  buildGraph,
  formatRules,
  loadRecords,
  matches,
  repoRelative,
  slashes,
} from "./lib.mjs";
import { measure, normalize } from "./measure.mjs";

const STATE_DIR = path.join(tmpdir(), "photobooth-memory");
const EDIT_TOOLS =
  /^(Edit|Write|MultiEdit|NotebookEdit|apply_patch|edit_file|write_file|write_to_file|replace_file_content|multi_replace_file_content)$/;
const READ_TOOLS = /^(Read|view_file|read_file)$/;
const SHELL_TOOLS = /^(Bash|PowerShell|shell|run_command|exec_command)$/;
const BATCH_MS = 2000;

const stateFile = (e) =>
  path.join(
    STATE_DIR,
    `${e.session_id ?? e.conversation_id ?? "x"}-${e.agent_id ?? "main"}`.replace(/[^\w-]/g, "_") +
      ".json",
  );

function loadState(e) {
  const file = stateFile(e);
  const empty = { read: [], asked: {}, shown: [], wrote: false, stopped: false };
  return existsSync(file) ? { ...empty, ...JSON.parse(readFileSync(file, "utf8")) } : empty;
}

function saveState(e, s) {
  mkdirSync(STATE_DIR, { recursive: true });
  writeFileSync(stateFile(e), JSON.stringify(s));
}

function log(kind, data) {
  try {
    appendFileSync(
      EVENTS_FILE,
      `${JSON.stringify({ t: new Date().toISOString(), kind, ...data })}\n`,
    );
  } catch {
    // Measuring must never stop an edit.
  }
}

const PATCH_FILE = /^\*\*\* (?:Update|Add|Delete) File: (.+)$/gm;

// Files an edit tool is about to change, whatever the tool calls its argument.
function targets(input) {
  const i = input ?? {};
  const named = [i.file_path, i.notebook_path, i.path, i.Path, i.TargetFile, i.AbsolutePath].filter(
    Boolean,
  );
  const patch =
    typeof i === "string"
      ? i
      : [i.input, i.patch, i.command].filter((x) => typeof x === "string").join("\n");
  const patched = [...patch.matchAll(PATCH_FILE)].map((m) => m[1].trim());
  return [...named, ...patched];
}

// Antigravity gives PostToolUse no command output, so `memory show <id>` itself counts as reading it.
function shownIds(e) {
  if (e.tool !== "antigravity" || !SHELL_TOOLS.test(e.tool_name ?? "")) return [];
  const command = String(e.tool_input?.CommandLine ?? "");
  return /\bmemory\b.*\bshow\b/.test(command) ? (command.match(ID_RE) ?? []) : [];
}

function onRead(e, state) {
  const files = targets(e.tool_input).map(slashes);
  const fromFiles = files
    .filter((f) => f.includes("docs/memory/decisions/"))
    .map((f) => path.basename(f, ".md"));
  const output = SHELL_TOOLS.test(e.tool_name ?? "") ? JSON.stringify(e.tool_response ?? "") : "";
  const fromOutput =
    output.includes("memory") || output.includes("Luật:") ? (output.match(ID_RE) ?? []) : [];
  state.read = [...new Set([...state.read, ...fromFiles, ...fromOutput, ...shownIds(e)])];
}

// Skipping git hooks hides lint, test and decision checks; CI would only catch it after push.
// `-n` skips hooks only for commit; for push it is a dry run.
const SKIP_HOOKS =
  /(?:^|\s)--no-verify(?=\s|$)|\bgit\s+commit\b.*\s-n(?=\s|$)|\bLEFTHOOK=0\b|\bHUSKY=0\b/;
const GIT_WRITE = /\bgit\s+(?:commit|push|merge|rebase|am)\b/;
const TEST_FILE = /(?:\.test\.tsx?|\.spec\.ts)$|^tests\/rls\//;

function onShell(e) {
  const raw = String(e.tool_input?.command ?? e.tool_input?.CommandLine ?? "");
  // Heredoc bodies and quoted text (commit messages) are not flags: keep each heredoc's first line only.
  const command = raw
    .split("\n")
    .filter((_line, i, lines) => i === 0 || !lines.slice(0, i).some((l) => l.includes("<<")))
    .join("\n")
    .replace(/"[^"]*"|'[^']*'/g, '""');
  if (!GIT_WRITE.test(command) || !SKIP_HOOKS.test(command)) return {};
  log("deny", { tool: e.tool_name, kind: "skip-hooks" });
  return {
    deny: "Không được bỏ qua git hook (--no-verify, -n, LEFTHOOK=0). Sửa lỗi hook báo, hoặc dừng và báo người làm.",
  };
}

function workerEditsTest(e, files) {
  if (!/^worker/.test(String(e.agent_type ?? ""))) return false;
  return files.some((f) => TEST_FILE.test(f));
}

async function onEdit(e, state) {
  const files = targets(e.tool_input)
    .map((f) => repoRelative(f, e.cwd))
    .filter(Boolean);
  if (files.some((f) => f.startsWith("docs/memory/decisions/"))) state.wrote = true;
  if (workerEditsTest(e, files)) {
    log("deny", { tool: e.tool_name, files, kind: "worker-test" });
    return {
      deny: "Worker không được sửa file test. Test có vẻ sai thì dừng và báo `test-sai` kèm lý do cho điều phối.",
    };
  }
  const g = buildGraph(await loadRecords());
  const hit = g.active.filter((r) => files.some((f) => matches(f, r.ap_dung)));
  const now = Date.now();
  const hard = hit.filter((r) => r.do_chac === "cung" && r.trang_thai === "hieu-luc");
  const blocking = hard.filter(
    (r) => !(state.read.includes(r.id) && now - (state.asked[r.id] ?? now) >= BATCH_MS),
  );
  for (const r of blocking) state.asked[r.id] ??= now;
  if (blocking.length > 0) {
    log("deny", { tool: e.tool_name, files, ids: blocking.map((r) => r.id) });
    return {
      deny: [
        "File này có quyết định đã chốt:",
        formatRules(blocking, 1500),
        "Việc đang làm trái quyết định trên: dừng, hoàn lại mọi chỗ đã sửa, trích lời gốc, hỏi người làm giữ hay thay.",
        "Không trái: đọc file quyết định nêu trên (hoặc `npm run memory -- show <id>`), rồi sửa lại.",
      ].join("\n\n"),
    };
  }
  if (hard.length > 0) log("pass", { tool: e.tool_name, files, ids: hard.map((r) => r.id) });
  const soft = hit.filter((r) => !hard.includes(r) && !state.shown.includes(r.id));
  if (soft.length === 0) return {};
  state.shown.push(...soft.map((r) => r.id));
  log("context", { tool: e.tool_name, files, ids: soft.map((r) => r.id) });
  return {
    context: `Quyết định liên quan (không chặn, đổi thì phải ghi lớp mới):\n\n${formatRules(soft, 1500)}`,
  };
}

const DECIDED = /\b(chốt|đổi ý|giữ nguyên|bỏ đi|không dùng|mặc định)\b/iu;

function blockText(content) {
  if (typeof content === "string") return content;
  return (Array.isArray(content) ? content : [])
    .filter((b) => b?.type === "text" || b?.type === "input_text")
    .map((b) => b.text)
    .join("\n");
}

// What the person typed in one transcript line: not tool results, hook feedback or app metadata.
function userText(line) {
  let entry;
  try {
    entry = JSON.parse(line);
  } catch {
    return "";
  }
  if (entry.isMeta || entry.isCompactSummary) return "";
  if (entry.type === "USER_INPUT") {
    const content = String(entry.content ?? "");
    return /<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/.exec(content)?.[1] ?? content;
  }
  const message = entry.message ?? entry.payload ?? entry;
  return message.role === "user" ? blockText(message.content) : "";
}

function userSaidDecision(transcript) {
  if (!transcript || !existsSync(transcript)) return false;
  const tail = readFileSync(transcript, "utf8").split("\n").slice(-400);
  return tail.some((line) => DECIDED.test(userText(line)));
}

function onStop(e, state) {
  if (e.stop_hook_active || state.stopped || state.wrote) return {};
  if (!userSaidDecision(e.transcript_path)) return {};
  state.stopped = true;
  return {
    block:
      "Phiên này người làm có chốt hoặc đổi ý. Nếu chưa ghi: soạn bản ghi `de-xuat` bằng `npm run memory -- add` hoặc `supersede`, " +
      "lời gốc nguyên văn tối đa 3 câu, rồi báo người làm duyệt. Đã ghi hoặc không có quyết định thì dừng.",
  };
}

async function handle(e, state) {
  const event = e.hook_event_name;
  if (event === "SessionStart") {
    if (e.source === "compact") Object.assign(state, { asked: {}, shown: [], read: [] });
    return {};
  }
  if (event === "Stop") return onStop(e, state);
  // Antigravity takes no context from PreToolUse: it is queued and injected before the next model call.
  if (event === "PreInvocation") {
    const inject = (state.pending ?? []).join("\n\n");
    state.pending = [];
    return inject ? { inject } : {};
  }
  if (event === "PostToolUse") {
    if (READ_TOOLS.test(e.tool_name) || SHELL_TOOLS.test(e.tool_name)) onRead(e, state);
    return {};
  }
  if (event === "PreToolUse" && EDIT_TOOLS.test(e.tool_name ?? "")) return onEdit(e, state);
  if (event === "PreToolUse" && SHELL_TOOLS.test(e.tool_name ?? "")) return onShell(e);
  return {};
}

// Antigravity reads a JSON decision from stdout with exit 0. No output lets a tool run as usual:
// answering "allow" would skip the user's permission prompt.
function emitAntigravity(result) {
  if (result.deny) console.log(JSON.stringify({ decision: "deny", reason: result.deny }));
  else if (result.block)
    console.log(JSON.stringify({ decision: "continue", reason: result.block }));
  else if (result.inject) {
    const step = { systemMessage: { systemMessage: result.inject } };
    console.log(JSON.stringify({ injectSteps: [step] }));
  }
}

function emit(e, result) {
  if (e.tool === "antigravity") return emitAntigravity(result);
  if (result.deny) {
    console.error(result.deny);
    process.exitCode = 2;
  } else if (result.block) {
    console.log(JSON.stringify({ decision: "block", reason: result.block }));
  } else if (result.context) {
    console.log(
      JSON.stringify({
        hookSpecificOutput: { hookEventName: e.hook_event_name, additionalContext: result.context },
      }),
    );
  }
}

let event = {};
try {
  event = normalize(JSON.parse(readFileSync(0, "utf8")));
  const state = loadState(event);
  try {
    const measured = measure(event, state);
    if (measured) log(measured.kind, measured);
  } catch (error) {
    log("measure-error", { message: String(error?.message ?? error), tool: event.tool });
  }
  const result = await handle(event, state);
  if (event.tool === "antigravity" && result.context) {
    state.pending = [...(state.pending ?? []), result.context];
  }
  saveState(event, state);
  emit(event, result);
} catch (error) {
  log("error", { message: String(error?.message ?? error) });
  if (event.hook_event_name === "PreToolUse") {
    emit(event, {
      context: `⚠ Hook quyết định bị lỗi, sửa vẫn được cho qua: ${error?.message ?? error}. Chạy \`npm run memory -- why <file>\` bằng tay.`,
    });
  }
}
