// Decision store: Markdown files under docs/memory/ are the source; a local SQLite file is only an index.
// The index is rebuilt whenever a decision file is added, removed or changed (compared by name, size, mtime).
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const MEMORY = path.join(REPO, "docs/memory");
export const DECISIONS = path.join(MEMORY, "decisions");
export const JOURNAL = path.join(MEMORY, "journal");
export const MISTAKES = path.join(MEMORY, "mistakes");
export const INDEX_FILE = path.join(MEMORY, ".index.sqlite");
export const EVENTS_FILE = process.env.MEMORY_EVENTS_FILE ?? path.join(MEMORY, ".events.jsonl");

export const ENUMS = {
  trang_thai: ["de-xuat", "hieu-luc"],
  loai: ["bat-buoc", "cam", "gioi-han", "uu-tien"],
  do_chac: ["cung", "mem"],
  nhan: ["loi-thoi", "bo", "doi-y", "bo-sung", "nhan-nham"],
};
export const REQUIRED = ["id", "chu_de", "trang_thai", "nguoi_chot"];
export const ID_RE = /\b\d{8}-\d{4}-[a-z0-9-]+/g;

export const slashes = (p) => String(p ?? "").replaceAll("\\", "/");

export function walk(dir, ext = ".md") {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, ext));
    else if (entry.isFile() && entry.name.endsWith(ext) && entry.name !== "README.md")
      out.push(full);
  }
  return out.sort();
}

const unquote = (s) => s.trim().replace(/^["']/, "").replace(/["']$/, "");

// A small YAML subset: `key: value`, `key: [a, b]`, `key: { a: 1 }` (kept as text), `# comment`.
function parseValue(raw) {
  const hash = raw.indexOf(" #");
  const value = (hash >= 0 ? raw.slice(0, hash) : raw).trim();
  if (value.startsWith("[") && value.endsWith("]")) {
    return value.slice(1, -1).split(",").map(unquote).filter(Boolean);
  }
  return unquote(value);
}

function splitFrontmatter(text) {
  if (!text.startsWith("---\n")) return null;
  const end = text.indexOf("\n---", 4);
  if (end < 0) return null;
  return { head: text.slice(4, end), body: text.slice(end + 4).replace(/^\n/, "") };
}

export function parseRecord(file) {
  const text = readFileSync(file, "utf8").replaceAll("\r\n", "\n");
  const parts = splitFrontmatter(text);
  const meta = {};
  for (const line of parts?.head.split("\n") ?? []) {
    const colon = line.indexOf(":");
    const key = line.slice(0, colon);
    if (colon > 0 && /^[a-z_]+$/.test(key)) meta[key] = parseValue(line.slice(colon + 1));
  }
  return {
    file: slashes(path.relative(REPO, file)),
    meta,
    body: (parts ? parts.body : text).trim(),
    hasFrontmatter: Boolean(parts),
  };
}

export const SECTIONS = [
  "Luật hiện giờ",
  "Thay đổi",
  "Giữ nguyên",
  "Vì sao",
  "Lời gốc",
  "Đã thử, bỏ",
];

export function section(body, name) {
  const lines = body.split("\n");
  const start = lines.findIndex((l) => l.startsWith(`${name}:`));
  if (start < 0) return "";
  const out = [lines[start].slice(name.length + 1).trim()];
  for (const line of lines.slice(start + 1)) {
    if (SECTIONS.some((s) => line.startsWith(`${s}:`))) break;
    out.push(line);
  }
  return out.join("\n").trim();
}

const list = (v) => {
  if (Array.isArray(v)) return v;
  return v ? [v] : [];
};

function signature() {
  return walk(DECISIONS)
    .map((f) => {
      const s = statSync(f);
      return `${path.relative(DECISIONS, f)}:${s.size}:${s.mtimeMs}`;
    })
    .join("|");
}

async function openSqlite() {
  // node:sqlite prints an experimental warning; it means nothing to the reader of a hook.
  const emit = process.emitWarning;
  process.emitWarning = (w, ...rest) => {
    if (!String(w).includes("SQLite")) emit.call(process, w, ...rest);
  };
  const { DatabaseSync } = await import("node:sqlite");
  return new DatabaseSync(INDEX_FILE);
}

function refresh(db) {
  db.exec("CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)");
  db.exec("CREATE TABLE IF NOT EXISTS records (id TEXT, file TEXT PRIMARY KEY, json TEXT)");
  const sig = signature();
  if (db.prepare("SELECT v FROM meta WHERE k = 'sig'").get()?.v === sig) return;
  db.exec("BEGIN");
  db.exec("DELETE FROM records");
  const insert = db.prepare("INSERT INTO records (id, file, json) VALUES (?, ?, ?)");
  for (const f of walk(DECISIONS)) {
    const r = parseRecord(f);
    insert.run(String(r.meta.id ?? ""), r.file, JSON.stringify(r));
  }
  db.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('sig', ?)").run(sig);
  db.exec("COMMIT");
}

export async function loadRecords() {
  let db;
  try {
    db = await openSqlite();
  } catch {
    return walk(DECISIONS).map(parseRecord);
  }
  try {
    refresh(db);
    return db
      .prepare("SELECT json FROM records ORDER BY file")
      .all()
      .map((row) => JSON.parse(row.json));
  } finally {
    db.close();
  }
}

function makeChain(byId) {
  return (id, field) => {
    const seen = [];
    let cur = id;
    while (cur && byId.has(cur)) {
      if (seen.includes(cur)) return { path: seen, cycle: true, missing: null };
      seen.push(cur);
      cur = byId.get(cur).meta[field];
    }
    return { path: seen, cycle: false, missing: cur && !byId.has(cur) ? cur : null };
  };
}

const isEmpty = (v) => v === undefined || v === "" || (Array.isArray(v) && v.length === 0);

// A field left empty takes its value from the record it restores, then from the record below it.
function makeInherited(byId) {
  return (rec, field) => {
    const seen = new Set();
    let cur = rec;
    while (cur && !seen.has(cur.meta.id)) {
      seen.add(cur.meta.id);
      if (!isEmpty(cur.meta[field])) return cur.meta[field];
      cur = byId.get(cur.meta.khoi_phuc) ?? byId.get(cur.meta.de_len);
    }
    return undefined;
  };
}

// Builds the graph: topics (root id, inherited through de_len), heads, and the rule each head carries.
// A proposal (de-xuat) on top of a rule does not replace it: both are shown until the proposal is accepted.
export function buildGraph(records) {
  const byId = new Map(records.filter((r) => r.meta.id).map((r) => [r.meta.id, r]));
  const supersededBy = new Map();
  for (const r of records.filter((x) => x.meta.trang_thai !== "de-xuat")) {
    const parent = r.meta.de_len;
    if (parent) supersededBy.set(parent, [...(supersededBy.get(parent) ?? []), r.meta.id]);
  }
  const chain = makeChain(byId);
  const inherited = makeInherited(byId);
  const topicOf = (id) => chain(id, "de_len").path.at(-1) ?? id;

  function rule(rec) {
    const restore = chain(rec.meta.id, "khoi_phuc");
    const source = byId.get(restore.path.at(-1));
    return {
      text: section(source?.body ?? "", "Luật hiện giờ"),
      from: source?.meta.id,
      cycle: restore.cycle,
    };
  }

  const effective = (rec) => ({
    id: rec.meta.id,
    file: rec.file,
    chu_de: inherited(rec, "chu_de"),
    trang_thai: rec.meta.trang_thai,
    loai: inherited(rec, "loai"),
    do_chac: inherited(rec, "do_chac") ?? "mem",
    nguoi_chot: rec.meta.nguoi_chot,
    ap_dung: list(inherited(rec, "ap_dung")),
    test_giu: list(inherited(rec, "test_giu")),
    tags: list(inherited(rec, "tags")),
    nhan: rec.meta.nhan,
    khoi_phuc: rec.meta.khoi_phuc,
    rule: rule(rec),
    why: section(rec.body, "Vì sao"),
    words: section(rec.body, "Lời gốc"),
  });

  const heads = records.filter((r) => r.meta.id && !supersededBy.has(r.meta.id));
  const topics = new Map();
  for (const r of records.filter((x) => x.meta.id)) {
    const t = topicOf(r.meta.id);
    topics.set(t, [...(topics.get(t) ?? []), r]);
  }
  // A head that drops its topic without restoring anything carries no rule.
  const dropped = (r) => ["bo", "loi-thoi"].includes(r.meta.nhan) && !r.meta.khoi_phuc;
  const active = heads.filter((r) => !dropped(r)).map(effective);

  return { byId, supersededBy, chain, topicOf, topics, heads, active, effective };
}

function globToRegExp(glob) {
  let re = "";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === "*" && glob[i + 1] === "*") {
      re += ".*";
      i += glob[i + 2] === "/" ? 2 : 1;
    } else if (c === "*") re += "[^/]*";
    else if (c === "?") re += "[^/]";
    else re += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${re}$`, "i");
}

export const matches = (file, patterns) =>
  patterns.some((p) => globToRegExp(slashes(p).replace(/^\.\//, "")).test(slashes(file)));

export function repoRelative(file, cwd = process.cwd()) {
  const abs = path.resolve(cwd, String(file ?? ""));
  const rel = slashes(path.relative(REPO, abs));
  return rel.startsWith("../") || path.isAbsolute(rel) ? null : rel;
}

const SKIP_DIRS = new Set([".git", "node_modules", ".next", "test-results", "playwright-report"]);

export function repoFiles() {
  const out = [];
  const go = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (SKIP_DIRS.has(e.name)) continue;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) go(full);
      else out.push(slashes(path.relative(REPO, full)));
    }
  };
  go(REPO);
  return out;
}

export function people() {
  const file = path.join(MEMORY, "people.yaml");
  if (!existsSync(file)) return [];
  const out = [];
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    const colon = trimmed.indexOf(":");
    if (colon < 0) continue;
    const isStart = trimmed.startsWith("- ");
    const key = trimmed.slice(isStart ? 2 : 0, colon).trim();
    const value = parseValue(trimmed.slice(colon + 1));
    if (isStart) out.push({ [key]: value });
    else if (out.length > 0) out.at(-1)[key] = value;
  }
  return out;
}

export function cap(text, max) {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 40).trimEnd()}\n… (cắt, còn ${text.length - max + 40} ký tự)`;
}

function ruleBlock(r) {
  const state = r.trang_thai === "de-xuat" ? " · ĐỀ XUẤT, chưa duyệt" : "";
  return [
    `[${r.do_chac}${state}] ${r.chu_de} — ${r.id} (${r.nguoi_chot})`,
    `  Luật: ${r.rule.text || "(trống)"}`,
    r.rule.from === r.id ? "" : `  Khôi phục từ: ${r.rule.from}`,
    r.words ? `  Lời gốc: ${r.words}` : "",
    `  File: ${r.file}`,
  ]
    .filter(Boolean)
    .join("\n");
}

// One block per rule, `cung` first, within a character cap; the rest is counted, never dropped silently.
export function formatRules(rules, max) {
  const rank = (r) => (r.do_chac === "cung" ? 0 : 1);
  const sorted = [...rules].sort((a, b) => rank(a) - rank(b));
  const blocks = [];
  let used = 0;
  for (const [i, r] of sorted.entries()) {
    const block = ruleBlock(r);
    if (i > 0 && used + block.length > max) {
      blocks.push(`… còn ${sorted.length - i} luật. Chạy \`npm run memory -- why <file> --all\`.`);
      break;
    }
    blocks.push(block);
    used += block.length;
  }
  return blocks.join("\n\n");
}
