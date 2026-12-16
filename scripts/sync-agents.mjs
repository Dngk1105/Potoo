// Copies every skill in .agents/skills (the source shared by Claude, Codex and Antigravity) to .claude/skills,
// because Claude Code only loads skills from .claude/skills. Skills that exist only in .claude/skills are left alone.
// Usage: node scripts/sync-agents.mjs          copy source over the copy
//        node scripts/sync-agents.mjs --check  exit 1 when the two sides differ
import { cpSync, existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join, relative } from "node:path";

const SOURCE = ".agents/skills";
const TARGET = ".claude/skills";
const check = process.argv.includes("--check");

/** Every file under dir, as paths relative to dir with forward slashes. */
function files(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)).replaceAll("\\", "/"))
    .sort();
}

/** Files that are missing, extra or different in the copy of one skill. */
function differences(skill) {
  const from = join(SOURCE, skill);
  const to = join(TARGET, skill);
  const source = files(from);
  const copy = new Set(files(to));
  const changed = source.filter(
    (file) =>
      !copy.has(file) || !readFileSync(join(from, file)).equals(readFileSync(join(to, file))),
  );
  const extra = [...copy].filter((file) => !source.includes(file));
  return [...changed, ...extra].map((file) => `${skill}/${file}`);
}

const skills = readdirSync(SOURCE, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
const drift = skills.flatMap((skill) => differences(skill));

if (check) {
  if (drift.length > 0) {
    console.error(`sync-agents: ${TARGET} differs from ${SOURCE}:\n  ${drift.join("\n  ")}`);
    console.error("Edit the source in .agents/skills, then run: node scripts/sync-agents.mjs");
    process.exit(1);
  }
  console.log(`sync-agents: ${skills.length} skills in sync.`);
} else {
  for (const skill of skills) {
    rmSync(join(TARGET, skill), { force: true, recursive: true });
    cpSync(join(SOURCE, skill), join(TARGET, skill), { recursive: true });
  }
  console.log(`sync-agents: copied ${skills.length} skills to ${TARGET}.`);
}
