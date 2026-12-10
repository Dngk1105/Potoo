import { authenticateWorker, workerEnabled, workerError } from "../../../../worker-machine";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await authenticateWorker(request);
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  if (!uuid.test(id)) return workerError(400, "INVALID_REQUEST", "Invalid request");
  if (!workerEnabled()) return workerError(410, "GONE", "Worker disabled");
  try {
    const renewed = await auth.db.rpc("k408_worker_renew", {
      p_machine: auth.machineId,
      p_job: id.toLowerCase(),
    });
    if (renewed.error) return workerError(503, "SERVICE_UNAVAILABLE", "Unavailable");
    // Null: taken by another machine, or switched off. The worker must stop and leave the room.
    if (!renewed.data) return workerError(410, "GONE", "Job is gone");
    return Response.json(
      { leaseExpiresAt: renewed.data as string },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return workerError(503, "SERVICE_UNAVAILABLE", "Unavailable");
  }
}
