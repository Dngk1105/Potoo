// Claude Code hook: no edit of a code file before the `photobooth-code` skill is loaded.
//   PostToolUse on Skill or Read: notes that this agent has loaded the skill, or read its file.
//   PreToolUse on an edit: refuses when there is no such note.
// Each subagent has its own note, because it does not see what its parent has read. Anything
// unexpected lets the edit through: a broken hook must not stop the work.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const CODE = /\.(ts|tsx|mjs|css|sql)$/;
const SKILL_FILE = /\/skills\/photobooth-code\/SKILL\.md$/;
const NOTES = path.join(tmpdir(), "photobooth-code-skill");

const slashes = (file) => String(file ?? "").replaceAll("\\", "/");

function noteOf({ session_id: session, agent_id: agent }) {
  return path.join(NOTES, `${session}-${agent ?? "main"}`.replace(/[^\w-]/g, "_"));
}

function loads({ tool_name: tool, tool_input: input }) {
  if (tool === "Skill") return /(^|:)photobooth-code$/.test(input?.skill ?? "");
  return tool === "Read" && SKILL_FILE.test(slashes(input?.file_path));
}

function isCodeOfRepo({ tool_input: input, cwd }) {
  const file = path.resolve(cwd ?? ".", String(input?.file_path ?? ""));
  if (!CODE.test(file)) return false;
  const root = process.env.CLAUDE_PROJECT_DIR ?? cwd ?? ".";
  const inside = slashes(path.relative(path.resolve(root), file));
  return !inside.startsWith("../") && !path.isAbsolute(inside);
}

function main() {
  const event = JSON.parse(readFileSync(0, "utf8"));
  if (!event.session_id) return;
  const note = noteOf(event);
  if (event.hook_event_name === "PostToolUse") {
    if (!loads(event)) return;
    mkdirSync(NOTES, { recursive: true });
    writeFileSync(note, "");
    return;
  }
  if (event.hook_event_name !== "PreToolUse" || !isCodeOfRepo(event) || existsSync(note)) return;
  console.error(
    "Chưa nạp luật viết code của repo. Nạp skill `photobooth-code` (hoặc Read .claude/skills/photobooth-code/SKILL.md), rồi sửa lại file này.",
  );
  process.exitCode = 2;
}

try {
  main();
} catch {
  // Lets the edit through.
}
