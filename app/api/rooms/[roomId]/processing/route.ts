import { NextRequest } from "next/server";
import { liveKitRoomService } from "../../../livekit-server";
import { withRouteAuth } from "../../../route-auth";
import { WORKER_IDENTITY_PREFIX } from "../../../worker-identity";
import { workerEnabled, workerMaxJobs } from "../../../worker-machine";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const error = (status: number, code: string, message: string) =>
  Response.json({ error: { code, message } }, { status, headers: { "Cache-Control": "no-store" } });

/** Whether the feature is on here, and whether the caller has a job running. */
export async function GET(request: NextRequest, context: { params: Promise<{ roomId: string }> }) {
  return withRouteAuth(request, async ({ user, createAdminClient }) => {
    const { roomId } = await context.params;
    if (!uuid.test(roomId)) return error(400, "INVALID_REQUEST", "Invalid request");
    const available = workerEnabled();
    if (!available) return Response.json({ available, enabled: false });
    const job = await createAdminClient()
      .from("worker_jobs")
      .select("id")
      .eq("room_id", roomId.toLowerCase())
      .eq("user_id", user.id)
      .maybeSingle();
    if (job.error) return error(503, "SERVICE_UNAVAILABLE", "Service unavailable");
    return Response.json({ available, enabled: job.data !== null });
  });
}

/**
 * Asks the worker cluster to process the caller's own camera, or stops it. The caller can only
 * switch their own job; there is no way to name someone else. Off unless the feature flag is set.
 */
export async function POST(request: NextRequest, context: { params: Promise<{ roomId: string }> }) {
  return withRouteAuth(request, async ({ user, createAdminClient }) => {
    const { roomId } = await context.params;
    if (!uuid.test(roomId)) return error(400, "INVALID_REQUEST", "Invalid request");
    const body: unknown = await request.json().catch(() => null);
    const enabled = (body as { enabled?: unknown } | null)?.enabled;
    if (typeof enabled !== "boolean") return error(400, "INVALID_REQUEST", "Invalid request");
    if (enabled && !workerEnabled()) return error(409, "DISABLED", "Server processing is off");
    try {
      const { data, error: failure } = await createAdminClient().rpc("k408_set_processing", {
        p_room: roomId.toLowerCase(),
        p_user: user.id,
        p_enabled: enabled,
        p_max_jobs: workerMaxJobs(),
      });
      if (failure) return error(503, "SERVICE_UNAVAILABLE", "Service unavailable");
      const result = data as { code: string; jobId?: string | null };
      if (result.code === "NOT_MEMBER") return error(403, "FORBIDDEN", "Forbidden");
      // Cap reached: the caller's own machine keeps doing the work, as without a cluster.
      if (result.code === "FULL") return error(409, "FULL", "No free worker seat");
      if (!enabled && result.jobId) {
        const liveKit = liveKitRoomService();
        if (liveKit) {
          await Promise.resolve(
            liveKit.remove(roomId, `${WORKER_IDENTITY_PREFIX}${result.jobId}`),
          ).catch(() => {});
        }
      }
      return Response.json({ enabled }, { headers: { "Cache-Control": "no-store" } });
    } catch {
      return error(503, "SERVICE_UNAVAILABLE", "Service unavailable");
    }
  });
}
