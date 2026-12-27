import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { spawn } from "node:child_process";
// Shared helpers for local integration scripts: seed users, a Next.js dev server, assertions.
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
nextEnv.loadEnvConfig(root);

export const env = process.env;
if (
  !env.NEXT_PUBLIC_SUPABASE_URL ||
  !env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  !env.SUPABASE_SECRET_KEY
)
  throw new Error("Missing local Supabase configuration");
if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(env.NEXT_PUBLIC_SUPABASE_URL).hostname))
  throw new Error("Test requires local Supabase");

export const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Seed users from supabase/seed.sql (local only).
export const SEED_PASSWORD = "Password123!";
export const seed = {
  an: { id: "5eed0001-0000-4000-8000-000000000001", email: "an@potoo.test" },
  binh: { id: "5eed0001-0000-4000-8000-000000000002", email: "binh@potoo.test" },
  chi: { id: "5eed0001-0000-4000-8000-000000000003", email: "chi@potoo.test" },
  duy: { id: "5eed0001-0000-4000-8000-000000000004", email: "duy@potoo.test" },
};

export async function signIn(user) {
  const client = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
  const { data, error } = await client.auth.signInWithPassword({
    email: user.email,
    password: SEED_PASSWORD,
  });
  if (error || !data.session || data.user.id !== user.id)
    throw new Error(`Could not sign in ${user.email}; run npm run db:reset`);
  return { ...user, access: data.session.access_token };
}

export async function freePort() {
  const probe = net.createServer();
  await new Promise((resolve, reject) => {
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", resolve);
  });
  const port = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Starts the app with the real LiveKit adapter. Returns { base, stop }.
 * `command`: "dev", or "start" for the build that is there (run `npx next build` first).
 */
export async function startApp(extraEnv = {}, command = "dev") {
  const port = await freePort();
  const child = spawn(
    process.execPath,
    [
      path.join(root, "node_modules/next/dist/bin/next"),
      command,
      "-H",
      "127.0.0.1",
      "-p",
      String(port),
    ],
    {
      cwd: root,
      env: { ...process.env, REALTIME_ADAPTER: "real", ...extraEnv },
      stdio: process.env.TEST_APP_LOG ? "inherit" : "ignore",
    },
  );
  const base = `http://127.0.0.1:${port}`;
  const stop = () =>
    new Promise((resolve) => {
      if (child.exitCode !== null || child.signalCode !== null) return resolve();
      child.once("exit", resolve);
      child.kill();
    });
  for (let i = 0; i < 600; i++) {
    if (child.exitCode !== null) break;
    try {
      // /api/health also checks that env points at local Supabase and LiveKit.
      const response = await fetch(`${base}/api/health`);
      if (response.ok) return { base, stop };
    } catch {
      /* Wait for the dev server. */
    }
    await delay(200);
  }
  await stop();
  throw new Error("Application did not start");
}

export function api(base) {
  return async (user, method, pathname, body) => {
    const response = await fetch(`${base}${pathname}`, {
      method,
      headers: { "content-type": "application/json", authorization: `Bearer ${user.access}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      /* Non-JSON body. */
    }
    return { status: response.status, json };
  };
}

let passed = 0;
export function check(name, condition, detail = "") {
  if (!condition) throw new Error(`FAIL: ${name} ${detail}`.trim());
  passed++;
  console.log(`ok ${passed} - ${name}`);
}
export const passedCount = () => passed;

/** Deletes rooms by id; room_members and sessions cascade. */
export async function deleteRooms(ids) {
  let failed = false;
  for (const id of ids) {
    const { error } = await admin.from("rooms").delete().eq("id", id);
    if (error) failed = true;
  }
  if (failed) console.error("Cleanup: could not delete every test room");
  return !failed;
}
