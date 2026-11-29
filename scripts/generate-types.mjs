// Generates core/db/types.ts from the local Supabase database (schema public).
// Needs `npx supabase start` with all migrations applied. Usage: npm run gen:types
import { spawnSync } from "node:child_process";
import { renameSync, writeFileSync } from "node:fs";

const OUT = "core/db/types.ts";
const win = process.platform === "win32";

const gen = spawnSync(
  "npx",
  ["supabase", "gen", "types", "typescript", "--local", "--schema", "public"],
  {
    encoding: "utf8",
    shell: win, // npx is npx.cmd on Windows
  },
);
if (gen.status !== 0 || !gen.stdout.includes("export type Database")) {
  console.error(
    gen.stderr || "supabase gen types returned no Database type. Is `supabase start` running?",
  );
  process.exit(1);
}

// Write to a temp file first so a failed run never leaves a half-written types.ts.
writeFileSync(`${OUT}.tmp`, gen.stdout);
renameSync(`${OUT}.tmp`, OUT);

const fmt = spawnSync("npx", ["prettier", "--write", OUT], { stdio: "inherit", shell: win });
process.exit(fmt.status ?? 0);
