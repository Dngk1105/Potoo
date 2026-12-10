import "server-only";

import { createHash } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/** Version of the server/worker protocol (`proposals/worker-protocol.md`). Older workers get 426. */
export const WORKER_PROTOCOL_VERSION = 1;

/** Seconds a free worker waits before asking again. */
export const WORKER_IDLE_RETRY_SECONDS = 10;

/** The same while anyone's video is being processed: the wait adds to how long a lost one is gone. */
export const WORKER_BUSY_RETRY_SECONDS = 1;

export const hashWorkerKey = (key: string) => createHash("sha256").update(key).digest("hex");

export const workerError = (status: number, code: string, message: string) =>
  Response.json({ error: { code, message } }, { status, headers: { "Cache-Control": "no-store" } });

/** The feature is off unless this is "1"; the same flag hides the buttons in the app. */
export const workerEnabled = () => process.env.NEXT_PUBLIC_WORKER_ENABLED === "1";

/** Cap on jobs running at once across all rooms (each takes a LiveKit seat). */
export function workerMaxJobs(): number {
  const parsed = Number.parseInt(process.env.WORKER_MAX_JOBS ?? "", 10);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : 8;
}

export function workerDb(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) return null;
  return createClient(url, secret, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}

export type WorkerAuth =
  { ok: true; db: SupabaseClient; machineId: string } | { ok: false; response: Response };

/** Finds the machine behind `Authorization: Bearer <key>`. Revoked or unknown keys are 401. */
export async function authenticateWorker(request: Request): Promise<WorkerAuth> {
  const key = request.headers.get("authorization")?.match(/^Bearer ([^\s,]+)$/i)?.[1];
  if (!key) return { ok: false, response: workerError(401, "UNAUTHENTICATED", "Unauthorized") };
  const db = workerDb();
  if (!db) return { ok: false, response: workerError(503, "SERVICE_UNAVAILABLE", "Unavailable") };
  const found = await db
    .from("worker_machines")
    .select("id")
    .eq("key_hash", hashWorkerKey(key))
    .is("revoked_at", null)
    .maybeSingle();
  if (found.error) {
    return { ok: false, response: workerError(503, "SERVICE_UNAVAILABLE", "Unavailable") };
  }
  if (!found.data) {
    return { ok: false, response: workerError(401, "UNAUTHENTICATED", "Unauthorized") };
  }
  return { ok: true, db, machineId: found.data.id };
}
