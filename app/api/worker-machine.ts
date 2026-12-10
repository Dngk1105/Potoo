import "server-only";

import { createHash } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { liveKitRoomService } from "./livekit-server";
import { WORKER_IDENTITY_PREFIX } from "./worker-identity";

/** Version of the server/worker protocol (`docs/design/effect-worker.md`). Older workers get 426. */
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

/**
 * Takes a machine whose key was revoked out of the rooms it is in, instead of trusting it to leave.
 * Out of the room first: once the job is free, another machine joins under the same name.
 */
async function evict(db: SupabaseClient, machineId: string): Promise<void> {
  const jobs = await db.from("worker_jobs").select("id,room_id").eq("machine_id", machineId);
  const liveKit = liveKitRoomService();
  for (const job of (jobs.data ?? []) as { id: string; room_id: string }[]) {
    await liveKit?.remove(job.room_id, `${WORKER_IDENTITY_PREFIX}${job.id}`).catch(() => {});
    await db.rpc("k408_worker_release", { p_machine: machineId, p_job: job.id });
  }
}

/** Finds the machine behind `Authorization: Bearer <key>`. Revoked or unknown keys are 401. */
export async function authenticateWorker(request: Request): Promise<WorkerAuth> {
  const key = request.headers.get("authorization")?.match(/^Bearer ([^\s,]+)$/i)?.[1];
  if (!key) return { ok: false, response: workerError(401, "UNAUTHENTICATED", "Unauthorized") };
  const db = workerDb();
  if (!db) return { ok: false, response: workerError(503, "SERVICE_UNAVAILABLE", "Unavailable") };
  const found = await db
    .from("worker_machines")
    .select("id,revoked_at")
    .eq("key_hash", hashWorkerKey(key))
    .maybeSingle();
  if (found.error) {
    return { ok: false, response: workerError(503, "SERVICE_UNAVAILABLE", "Unavailable") };
  }
  if (found.data?.revoked_at) await evict(db, found.data.id);
  if (!found.data || found.data.revoked_at) {
    return { ok: false, response: workerError(401, "UNAUTHENTICATED", "Unauthorized") };
  }
  return { ok: true, db, machineId: found.data.id };
}
