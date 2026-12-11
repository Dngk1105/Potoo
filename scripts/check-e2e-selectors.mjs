// Fails when an e2e spec points at a data-slot that no source file defines any more.
// Catches a renamed or removed slot in seconds, before a 10-minute Playwright run reaches that step.
//
//   node scripts/check-e2e-selectors.mjs
//
// What counts as defined: data-slot="x", data-slot={"x"}, dataSlot="x" (props that forward to data-slot),
// el.setAttribute("data-slot", "x") / el.dataset.slot = "x" in code, and template slots such as data-slot={`panel-${id}`} (they define the prefix "panel-").
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const REPO = join(import.meta.dirname, "..");
const SOURCE_DIRS = ["app", "core", "modules"];

function walk(dir, keep) {
  const out = [];
  for (const entry of readdirSync(join(REPO, dir), { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const rel = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(rel, keep));
    else if (keep(entry.name)) out.push(rel);
  }
  return out;
}

const isSource = (name) => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name);
const read = (file) => readFileSync(join(REPO, file), "utf8");

// ---------- What the app defines ----------

const exact = new Set();
const prefixes = new Set();
for (const file of SOURCE_DIRS.flatMap((dir) => walk(dir, isSource))) {
  const text = read(file);
  for (const m of text.matchAll(/(?:data-slot|dataSlot)=\{?"([^"]+)"/g)) exact.add(m[1]);
  for (const m of text.matchAll(/(?:data-slot|dataSlot)=\{`([^`$]*)\$\{/g)) prefixes.add(m[1]);
  for (const m of text.matchAll(/(?:data-slot|dataSlot)=\{`([^`$]+)`\}/g)) exact.add(m[1]);
  // Elements made in code: el.setAttribute("data-slot", "x") or el.dataset.slot = "x".
  for (const m of text.matchAll(/setAttribute\(\s*"data-slot",\s*"([^"]+)"/g)) exact.add(m[1]);
  for (const m of text.matchAll(/dataset\.slot\s*=\s*"([^"]+)"/g)) exact.add(m[1]);
}

// ---------- What the specs use ----------

// [data-slot="x"], [data-slot='x'], [data-slot=x], and ^= for a prefix.
const SELECTOR = /data-slot(\^?)=\\?["']?([A-Za-z0-9_${}-]+)/g;

const problems = [];
for (const file of walk("e2e", (name) => name.endsWith(".ts"))) {
  const lines = read(file).split("\n");
  lines.forEach((line, index) => {
    for (const m of line.matchAll(SELECTOR)) {
      const [, startsWith, slot] = m;
      if (slot.includes("$")) continue; // built at run time; nothing to compare
      const known = startsWith
        ? [...exact].some((s) => s.startsWith(slot)) ||
          [...prefixes].some((p) => p.startsWith(slot))
        : exact.has(slot) || [...prefixes].some((p) => slot.startsWith(p));
      if (!known)
        problems.push(
          `${relative(REPO, join(REPO, file))}:${index + 1}: data-slot "${slot}" is not defined in app/, core/ or modules/`,
        );
    }
  });
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  console.error(
    `\n${problems.length} e2e selector(s) point at a data-slot that no longer exists. Fix the spec or restore the slot.`,
  );
  process.exit(1);
}
console.log(`e2e selectors: ok (${exact.size} slots and ${prefixes.size} prefixes defined)`);
