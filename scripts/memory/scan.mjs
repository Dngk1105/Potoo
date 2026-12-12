// Checks for the text of the decision store: secrets and personal data, glossary terms, moved files.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { MEMORY, REPO, walk } from "./lib.mjs";

export const HIDDEN = "[ĐÃ ẨN]";

const PATTERNS = [
  ["email", /[\w.+-]{1,64}@[a-z0-9-]{1,63}\.[a-z]{2,10}/gi],
  ["số điện thoại", /(?:\+84|\b0)\d{9}\b/g],
  ["đường dẫn máy", /\b[a-z]:[\\/]users[\\/][^\s"'`)]+/gi],
  ["JWT", /\beyJ[\w-]{20,}\.[\w-]+\.[\w-]+/g],
  ["key Supabase", /\bsb_(?:secret|publishable)_\w{10,}/g],
  ["API key", /\bsk-[\w-]{20,}/g],
  ["private key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/g],
];
const ALLOWED = [/noreply@/i, /@example\./i];

// Values of .env.local are secrets wherever they appear, whatever they look like.
function envValues() {
  const file = path.join(REPO, ".env.local");
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8")
    .split(/\r?\n/)
    .map((l) =>
      l
        .slice(l.indexOf("=") + 1)
        .trim()
        .replace(/^["']/, "")
        .replace(/["']$/, ""),
    )
    .filter((v) => v.length >= 8);
}

function findSecrets(text, env) {
  const hits = [];
  for (const [kind, re] of PATTERNS) {
    for (const m of text.matchAll(re)) {
      if (!ALLOWED.some((a) => a.test(m[0]))) hits.push({ kind, value: m[0] });
    }
  }
  for (const v of env)
    if (text.includes(v)) hits.push({ kind: "giá trị trong .env.local", value: v });
  return hits;
}

// Every Markdown file of the store; with `fix`, each secret is replaced and the file must be reviewed again.
export function scanSecrets({ fix }) {
  const env = envValues();
  const errors = [];
  for (const file of walk(MEMORY)) {
    let text = readFileSync(file, "utf8");
    const hits = findSecrets(text, env);
    if (hits.length === 0) continue;
    const rel = path.relative(REPO, file).replaceAll("\\", "/");
    for (const h of hits) text = text.replaceAll(h.value, HIDDEN);
    if (fix) writeFileSync(file, text);
    const kinds = [...new Set(hits.map((h) => h.kind))].join(", ");
    const next = fix ? `. Đã thay bằng ${HIDDEN}; xem lại rồi stage lại` : ". Chạy check --fix";
    errors.push(`${rel}: có ${kinds}${next}`);
  }
  return errors;
}

function avoidTerms() {
  const file = path.join(REPO, "docs/glossary.yaml");
  if (!existsSync(file)) return [];
  const out = [];
  let term = "";
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (t.startsWith("- term:")) term = t.slice(7).trim();
    if (!t.startsWith("avoid:")) continue;
    const list = t.slice(6).trim().replace(/^\[/, "").replace(/\]$/, "").split(",");
    for (const raw of list) {
      const phrase = raw.split("(")[0].trim();
      if (phrase.length >= 4) out.push({ term, phrase });
    }
  }
  return out;
}

// Words the glossary says not to use; a hint, since a phrase can be right in another sense.
export function glossaryHints(records) {
  const terms = avoidTerms();
  const hints = [];
  for (const r of records) {
    const body = r.body.toLowerCase();
    for (const { term, phrase } of terms) {
      if (body.includes(phrase.toLowerCase()))
        hints.push(`${r.file}: "${phrase}" → dùng "${term}" (docs/glossary.yaml)`);
    }
  }
  return hints;
}

const isGlob = (p) => /[*?]/.test(p);

// A path in ap_dung or test_giu that no longer exists, when exactly one file has the same name: the file moved.
export function movedPath(pattern, files) {
  if (isGlob(pattern)) return null;
  const name = pattern.split("/").at(-1);
  const same = files.filter((f) => f.split("/").at(-1) === name);
  return same.length === 1 ? same[0] : null;
}

export function rewritePath(recordFile, from, to) {
  const file = path.join(REPO, recordFile);
  writeFileSync(file, readFileSync(file, "utf8").replaceAll(from, to));
}
