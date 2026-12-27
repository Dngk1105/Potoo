// Runs the real hook with the payload shapes documented for Antigravity and Claude Code.
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const dir = mkdtempSync(path.join(tmpdir(), "hook-test-"));
const env = { ...process.env, MEMORY_EVENTS_FILE: path.join(dir, "events.jsonl") };

function hook(payload: object) {
  return spawnSync(process.execPath, ["scripts/memory/hook.mjs"], {
    input: JSON.stringify(payload),
    encoding: "utf8",
    env,
  });
}

const antigravity = (event: string, extra: object) =>
  hook({
    hookEventName: event,
    conversationId: path.basename(dir),
    workspacePaths: [process.cwd()],
    ...extra,
  });

function transcript(name: string, line: object) {
  const file = path.join(dir, name);
  writeFileSync(file, `${JSON.stringify(line)}\n`);
  return file;
}

describe("hook with Antigravity", () => {
  it("denies with a JSON decision and exit 0", () => {
    const run = antigravity("PreToolUse", {
      toolCall: { name: "run_command", args: { CommandLine: "git commit --no-verify" } },
    });
    expect(run.status).toBe(0);
    expect(JSON.parse(run.stdout).decision).toBe("deny");
  });

  it("injects the decisions of an edited file before the next model call", () => {
    const file = JSON.stringify(path.resolve("app/page.tsx"));
    antigravity("PreToolUse", { toolCall: { name: "edit_file", args: { Path: file } } });
    const run = antigravity("PreInvocation", {});
    expect(JSON.parse(run.stdout).injectSteps[0].systemMessage.systemMessage).toContain("Luật");
  });

  it("keeps the agent going when the user decided something", () => {
    const transcriptPath = transcript("agy.jsonl", {
      type: "USER_INPUT",
      content: "<USER_REQUEST>\nchốt dùng màu này\n</USER_REQUEST>",
    });
    const run = antigravity("Stop", { transcriptPath });
    expect(JSON.parse(run.stdout).decision).toBe("continue");
  });
});

describe("hook with Claude Code", () => {
  it("ignores decision words inside tool results", () => {
    const content = [{ type: "tool_result", content: "quyết định đã chốt" }];
    const run = hook({
      hook_event_name: "Stop",
      session_id: `${path.basename(dir)}-claude`,
      transcript_path: transcript("claude.jsonl", {
        type: "user",
        message: { role: "user", content },
      }),
    });
    expect(run.stdout).toBe("");
  });
});
