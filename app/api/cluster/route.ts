import { NextRequest } from "next/server";
import { withRouteAuth } from "../route-auth";
import { workerEnabled } from "../worker-machine";
import { buildClusterView, type JobRow, type MachineRow } from "./cluster-view";

const fail = (status: number, code: string, message: string) =>
  Response.json({ error: { code, message } }, { status, headers: { "Cache-Control": "no-store" } });

/** Live state of the worker cluster for signed-in users. Off (404) unless the worker flag is set. */
export async function GET(request: NextRequest) {
  if (!workerEnabled()) return fail(404, "NOT_FOUND", "Not found");
  return withRouteAuth(request, async ({ createAdminClient }) => {
    const db = createAdminClient();
    const [machines, jobs] = await Promise.all([
      db.from("worker_machines").select("id, name, last_seen_at, capacity, revoked_at"),
      db.from("worker_jobs").select("id, machine_id, lease_expires_at"),
    ]);
    if (machines.error || jobs.error)
      return fail(503, "SERVICE_UNAVAILABLE", "Service unavailable");
    return Response.json(buildClusterView(machines.data as MachineRow[], jobs.data as JobRow[]), {
      headers: { "Cache-Control": "no-store" },
    });
  });
}
