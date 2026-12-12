// Docs drift check. Three modes:
//   node scripts/check-docs.mjs                  paths named in docs must exist
//   node scripts/check-docs.mjs --staged <msg>   commit-msg hook: code change needs its docs in the same commit
//   node scripts/check-docs.mjs --range <base>   CI: same rule over base...HEAD
// Bypass a code rule with a "Docs: none (reason)" line in the commit message.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, posix } from "node:path";

const REPO = join(import.meta.dirname, "..");
const ROOT_DIRS = new Set([
  "app",
  "core",
  "modules",
  "server",
  "services",
  "supabase",
  "e2e",
  "tests",
  "scripts",
  "docs",
  "public",
  ".github",
  ".claude",
  ".agents",
]);
const SKIP_CHARS = ["<", ">", "*", "{", "}", "$", "|", " ", "://", "..."];
const SKIP_DIRS = new Set(["_template", "ideas"]);

// ---------- 1. Paths named in docs must exist ----------

function walkDocs(dir) {
  const out = [];
  for (const entry of readdirSync(join(REPO, dir), { withFileTypes: true })) {
    const rel = posix.join(dir, entry.name);
    if (entry.isDirectory() && !SKIP_DIRS.has(entry.name)) out.push(...walkDocs(rel));
    if (entry.isFile() && entry.name.endsWith(".md")) out.push(rel);
  }
  return out;
}

function cleanPath(raw) {
  if (SKIP_CHARS.some((c) => raw.includes(c))) return "";
  const noAnchor = raw.split("#")[0];
  const noLine = noAnchor.replace(/:\d+$/, "");
  return noLine.startsWith("./") ? noLine.slice(2) : noLine;
}

function codeSpans(text) {
  const out = [];
  for (const m of text.matchAll(/`([^`\n]+)`/g)) {
    const path = cleanPath(m[1]);
    const first = path.split("/")[0];
    if (path.includes("/") && ROOT_DIRS.has(first)) out.push(path);
  }
  return out;
}

function mdLinks(text, file) {
  const out = [];
  for (const m of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    const target = m[1];
    if (target.startsWith("http") || target.startsWith("mailto:") || target.startsWith("#"))
      continue;
    const path = cleanPath(target);
    if (path) out.push(posix.join(dirname(file), path));
  }
  return out;
}

function checkLinks() {
  const files = [
    "AGENTS.md",
    "docs/architecture.md",
    "docs/writing-docs.md",
    ...walkDocs("docs/design"),
    ...walkDocs("docs/modules"),
    ...projectSkills().flatMap((name) => walkDocs(`.agents/skills/${name}`)),
  ];
  const problems = [];
  for (const file of files) {
    const text = readFileSync(join(REPO, file), "utf8");
    for (const path of new Set([...codeSpans(text), ...mdLinks(text, file)])) {
      if (!existsSync(join(REPO, path))) problems.push(`${file}: path does not exist: ${path}`);
    }
  }
  return problems;
}

// Team-written skills live in .agents/skills and are copied to .claude/skills.
// Skills installed per machine (see .gitignore) are left out.
function projectSkills() {
  return readdirSync(join(REPO, ".agents/skills")).filter((name) => name.startsWith("photobooth-"));
}

function checkSkillCopies() {
  const problems = [];
  for (const name of projectSkills()) {
    for (const file of walkDocs(`.agents/skills/${name}`)) {
      const copy = file.replace(".agents/", ".claude/");
      const same =
        existsSync(join(REPO, copy)) &&
        readFileSync(join(REPO, copy), "utf8") === readFileSync(join(REPO, file), "utf8");
      if (!same) problems.push(`${copy}: differs from ${file} (copy .agents over .claude)`);
    }
  }
  return problems;
}

// ---------- 2. Code change needs its docs ----------

const isTest = (f) => /\.test\.tsx?$/.test(f);
const RULES = [
  {
    what: "new API route",
    hit: (s, f) => s === "A" && f.startsWith("app/api/") && f.endsWith("/route.ts"),
    docs: ["docs/modules/server-api/api.md"],
  },
  {
    what: "new migration",
    hit: (s, f) => s === "A" && f.startsWith("supabase/migrations/") && f.endsWith(".sql"),
    docs: ["docs/design/database.md"],
  },
  {
    what: "change in core/contracts",
    hit: (_s, f) => f.startsWith("core/contracts/") && !isTest(f),
    docs: ["docs/design/contracts.md"],
  },
  {
    what: "new module",
    hit: (s, f) => s === "A" && /^modules\/[^/]+\/index\.ts$/.test(f),
    docs: ["docs/architecture.md", "docs/modules/README.md"],
  },
  {
    what: "new part of server/",
    hit: (s, f) => s === "A" && /^server\/[^/]+\/index\.ts$/.test(f),
    docs: ["docs/architecture.md"],
  },
];

function git(args) {
  return execFileSync("git", args, { cwd: REPO, encoding: "utf8" });
}

function parseChanges(nameStatus) {
  return nameStatus
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const cols = line.split("\t");
      return { status: cols[0][0], file: cols[cols.length - 1] };
    });
}

function checkChanges(changes, message) {
  if (/^Docs:\s*none/im.test(message)) return [];
  const touched = new Set(changes.map((c) => c.file));
  const problems = [];
  for (const rule of RULES) {
    const hits = changes.filter((c) => rule.hit(c.status, c.file));
    if (hits.length === 0 || rule.docs.some((d) => touched.has(d))) continue;
    problems.push(
      `${rule.what} (${hits[0].file}) without docs: change one of ${rule.docs.join(", ")} in the same commit, or add "Docs: none (reason)" to the message`,
    );
  }
  return problems;
}

// ---------- main ----------

function run(args) {
  const [mode, value] = args;
  if (mode === "--staged") {
    const changes = parseChanges(git(["diff", "--cached", "--name-status", "-M"]));
    return checkChanges(changes, readFileSync(value, "utf8"));
  }
  if (mode === "--range") {
    const changes = parseChanges(git(["diff", "--name-status", "-M", `${value}...HEAD`]));
    return checkChanges(changes, git(["log", `${value}..HEAD`, "--format=%B"]));
  }
  return [...checkLinks(), ...checkSkillCopies()];
}

if (process.env.SKIP_DOCS_CHECK === "1") process.exit(0);
const problems = run(process.argv.slice(2));
for (const p of problems) console.error(`docs: ${p}`);
if (problems.length > 0) process.exit(1);
console.log("docs: ok");
