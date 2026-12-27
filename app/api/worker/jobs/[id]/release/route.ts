import { uuid } from "@/server/http";
import { authenticateWorker, workerError } from "@/server/worker";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await authenticateWorker(request);
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  if (!uuid(id)) return workerError(400, "INVALID_REQUEST", "Invalid request");
  try {
    const released = await auth.db.rpc("k408_worker_release", {
      p_machine: auth.machineId,
      p_job: id.toLowerCase(),
    });
    if (released.error) return workerError(503, "SERVICE_UNAVAILABLE", "Unavailable");
    return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  } catch {
    return workerError(503, "SERVICE_UNAVAILABLE", "Unavailable");
  }
}
