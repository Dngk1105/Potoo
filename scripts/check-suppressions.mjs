// Keeps eslint-suppressions.json from growing. The total count of suppressed violations may only stay
// the same or go down compared with the base branch, so `--suppress-all` cannot hide new errors.
// Usage: node scripts/check-suppressions.mjs [baseRef]   (default: origin/dev)
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const FILE = "eslint-suppressions.json";
const base = process.argv[2] ?? "origin/dev";
const git = (...args) => execFileSync("git", args, { encoding: "utf8" });

const total = (json) =>
  Object.values(JSON.parse(json))
    .flatMap((rules) => Object.values(rules))
    .reduce((sum, entry) => sum + entry.count, 0);

let mergeBase;
try {
  mergeBase = git("merge-base", base, "HEAD").trim();
} catch {
  console.error(`check-suppressions: cannot find base ref "${base}". Run "git fetch origin dev".`);
  process.exit(1);
}

let before;
try {
  before = total(git("show", `${mergeBase}:${FILE}`));
} catch {
  // No suppressions file on the base: nothing to compare with.
  process.exit(0);
}
const now = total(readFileSync(FILE, "utf8"));

if (now > before) {
  console.error(
    `check-suppressions: ${FILE} grew from ${before} to ${now} suppressed violations.\n` +
      "Fix the new errors instead of suppressing them. Old errors fixed: run npx eslint --prune-suppressions.",
  );
  process.exit(1);
}
console.log(`check-suppressions: ${now} suppressed violations (base ${before}).`);
