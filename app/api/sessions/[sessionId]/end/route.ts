import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { isAnswer } from "@/server/db";
import { error, jsonObject, uuid, withRouteAuth } from "@/server/http";

// Host ends a session: sets `ended_at` once; START_SHOT can no longer select it.
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string }> },
) {
  return withRouteAuth(request, async ({ user, createAdminClient }) => {
    const { sessionId } = await context.params;
    const body = await jsonObject(request);
    if (!uuid(sessionId) || !body || Object.keys(body).length !== 0)
      return error(400, "INVALID_REQUEST", "Invalid request");
    const { data, error: dbError } = await createAdminClient().rpc("k407_end_session", {
      p_actor: user.id,
      p_session: sessionId.toLowerCase(),
    });
    if (dbError || !isAnswer(data)) return error(503, "SERVICE_UNAVAILABLE", "Service unavailable");
    if (data.code === "NOT_FOUND") return error(404, "NOT_FOUND", "Not found");
    if (data.code === "FORBIDDEN") return error(403, "FORBIDDEN", "Forbidden");
    if (data.code !== "OK" || typeof data.endedAt !== "string")
      return error(503, "SERVICE_UNAVAILABLE", "Service unavailable");
    return NextResponse.json({ sessionId: data.sessionId, endedAt: data.endedAt });
  });
}
