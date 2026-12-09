// Deletes Storage files that no strip or shot uses any more (k406_orphan_files, 24 hours old).
// Run daily from .github/workflows/keep-alive.yml, after k406_cleanup.
// Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY. Usage: node scripts/cleanup-files.mjs [--dry-run]
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) {
  // Not configured yet: do not fail the daily job that also keeps the project awake.
  console.log("::warning::cleanup-files skipped: Supabase URL or secret key is missing");
  process.exit(0);
}

const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const dryRun = process.argv.includes("--dry-run");
let removed = 0;
for (;;) {
  const { data: names, error } = await db.rpc("k406_orphan_files");
  if (error) throw error;
  if (dryRun) {
    console.log(names.join("\n"));
    break;
  }
  if (names.length === 0) break;
  const result = await db.storage.from("media").remove(names);
  if (result.error) throw result.error;
  // Nothing deleted means the next page would be the same one: stop instead of looping forever.
  if (result.data.length === 0) throw new Error(`Storage deleted none of ${names.length} files`);
  removed += result.data.length;
}
console.log(`cleanup-files: removed ${removed} file(s)`);
