import type { SupabaseClient } from "@supabase/supabase-js";
import { issueWorkerToken, liveKitConfig } from "../../livekit-server";
import {
  WORKER_BUSY_RETRY_SECONDS,
  WORKER_IDLE_RETRY_SECONDS,
  WORKER_PROTOCOL_VERSION,
  authenticateWorker,
  workerEnabled,
  workerError,
} from "../../worker-machine";

const LEASE_SECONDS = 5;

function parseBody(body: unknown): { version: number; capacity: number } | null {
  if (!body || typeof body !== "object") return null;
  const { version, capacity } = body as { version?: unknown; capacity?: unknown };
  if (typeof version !== "number" || !Number.isInteger(version)) return null;
  if (typeof capacity !== "number" || !Number.isInteger(capacity)) return null;
  if (capacity < 0 || capacity > 64) return null;
  return { version, capacity };
}

const idle = (seconds: number) =>
  new Response(null, {
    status: 204,
    headers: { "Retry-After": String(seconds), "Cache-Control": "no-store" },
  });

async function idleSeconds(db: SupabaseClient): Promise<number> {
  const { data } = await db.from("worker_jobs").select("id").limit(1).maybeSingle();
  return data ? WORKER_BUSY_RETRY_SECONDS : WORKER_IDLE_RETRY_SECONDS;
}

export async function POST(request: Request) {
  const auth = await authenticateWorker(request);
  if (!auth.ok) return auth.response;
  const body = parseBody(await request.json().catch(() => null));
  if (!body) return workerError(400, "INVALID_REQUEST", "Invalid request");
  if (body.version < WORKER_PROTOCOL_VERSION) {
    return workerError(426, "UPGRADE_REQUIRED", "Worker version too old");
  }
  if (!workerEnabled()) return idle(WORKER_IDLE_RETRY_SECONDS);
  const config = liveKitConfig();
  if (!config) return workerError(503, "SERVICE_UNAVAILABLE", "Unavailable");
  try {
    const claimed = await auth.db.rpc("k408_worker_claim", {
      p_machine: auth.machineId,
      p_capacity: body.capacity,
    });
    if (claimed.error) return workerError(503, "SERVICE_UNAVAILABLE", "Unavailable");
    const data = claimed.data as { code: string; jobId: string; roomId: string; userId: string };
    if (data.code !== "OK") return idle(await idleSeconds(auth.db));
    const token = await issueWorkerToken(config, {
      roomId: data.roomId,
      jobId: data.jobId,
      userId: data.userId,
    });
    return Response.json(
      {
        job: {
          id: data.jobId,
          roomId: data.roomId,
          userId: data.userId,
          livekitUrl: config.wsUrl,
          token,
          leaseSeconds: LEASE_SECONDS,
          // Accessories are drawn by the viewing machine for now; the worker only cuts the person out.
          accessories: [],
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return workerError(503, "SERVICE_UNAVAILABLE", "Unavailable");
  }
}
