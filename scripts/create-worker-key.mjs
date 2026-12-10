// Creates a worker machine and prints its key ONCE. Only the SHA-256 hash goes to the database.
// Usage: node scripts/create-worker-key.mjs <machine name>
// Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local (local Supabase by default).
// Revoke a machine: update public.worker_machines set revoked_at = now() where name = '<name>';
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

function loadEnv(file) {
  try {
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      const at = line.indexOf("=");
      if (at <= 0 || line.startsWith("#")) continue;
      const name = line.slice(0, at).trim();
      process.env[name] ??= line
        .slice(at + 1)
        .trim()
        .replace(/^["']|["']$/g, "");
    }
  } catch {
    // No file: rely on the real environment.
  }
}

loadEnv(".env.local");
loadEnv(".env");
const name = process.argv.slice(2).join(" ").trim();
if (!name || name.length > 60) {
  console.error("Usage: node scripts/create-worker-key.mjs <machine name, up to 60 characters>");
  process.exit(1);
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) {
  console.error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY are required.");
  process.exit(1);
}

const key = `wk_${randomBytes(24).toString("hex")}`;
const db = createClient(url, secret, { auth: { persistSession: false } });
const { error } = await db
  .from("worker_machines")
  .insert({ name, key_hash: createHash("sha256").update(key).digest("hex") });
if (error) {
  console.error(`Could not create the machine: ${error.message}`);
  process.exit(1);
}
console.log(`Machine "${name}" created. Its key (shown once, keep it out of the repo):\n${key}`);
console.log("Set it as WORKER_KEY on that machine.");
