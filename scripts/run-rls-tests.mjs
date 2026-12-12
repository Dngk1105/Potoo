// Runs every tests/rls/*.sql file against the local Supabase database, each inside a transaction
// that is rolled back. Files ending in .mjs (races between connections) run with node. Needs `npx supabase start` and the seed (`npx supabase db reset`).
// Uses `docker exec` on the Supabase database container, so no local psql install is required
// (works the same on Windows, macOS, Linux and in CI).
// Usage: npm run test:rls [-- tests/rls/four-users.sql]
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const DIR = "tests/rls";
// Container name is supabase_db_<project_id>; project_id is "potoo" in supabase/config.toml.
const CONTAINER = process.env.SUPABASE_DB_CONTAINER ?? "supabase_db_potoo";

const files = process.argv.slice(2).length
  ? process.argv.slice(2)
  : readdirSync(DIR)
      .filter((f) => /\.(sql|mjs)$/.test(f))
      .sort()
      .map((f) => join(DIR, f));

let failed = 0;
for (const file of files) {
  if (file.endsWith(".mjs")) {
    const run = spawnSync(process.execPath, [file], { encoding: "utf8" });
    console.log(`${run.status === 0 ? "PASS" : "FAIL"}  ${file}`);
    if (run.status !== 0) {
      failed += 1;
      console.error(run.stderr);
    }
    continue;
  }
  const sql = `begin;\n${readFileSync(file, "utf8")}\nrollback;\n`;
  const run = spawnSync(
    "docker",
    [
      "exec",
      "-i",
      CONTAINER,
      "psql",
      "-U",
      "postgres",
      "-d",
      "postgres",
      "-v",
      "ON_ERROR_STOP=1",
      "-q",
    ],
    { input: sql, encoding: "utf8" },
  );
  if (run.error) {
    console.error(`Cannot run docker: ${run.error.message}`);
    process.exit(2);
  }
  // Nested begin/rollback inside a test file only produce WARNINGs; real failures are ERROR lines.
  const ok = run.status === 0 && !/ERROR:/.test(run.stderr);
  console.log(`${ok ? "PASS" : "FAIL"}  ${file}`);
  if (!ok) {
    failed += 1;
    console.error(
      run.stderr
        .split("\n")
        .filter((l) => !l.includes("WARNING"))
        .join("\n"),
    );
  }
}
console.log(
  failed ? `\n${failed} of ${files.length} file(s) failed` : `\nAll ${files.length} file(s) passed`,
);
process.exit(failed ? 1 : 0);
