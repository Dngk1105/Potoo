import type { NextRequest } from "next/server";
import { isAnswer } from "@/server/db";
import { error as fail, uuid, withRouteAuth } from "@/server/http";

/** Save a personal copy of a strip the caller is in. Saving twice returns the same copy. */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ stripId: string }> },
) {
  return withRouteAuth(request, async ({ user, createAdminClient }) => {
    const { stripId } = await params;
    if (!uuid(stripId)) return fail(400, "INVALID_REQUEST", "Invalid request");
    const { data, error } = await createAdminClient().rpc("k406_save_strip", {
      p_actor: user.id,
      p_strip: stripId.toLowerCase(),
    });
    if (error || !isAnswer(data)) return fail(503, "SERVICE_UNAVAILABLE", "Service unavailable");
    const result = data as { code?: string; stripId?: string };
    if (result.code === "OK") return Response.json({ stripId: result.stripId });
    if (result.code === "NOT_FOUND") return fail(404, "NOT_FOUND", "Not found");
    if (result.code === "FORBIDDEN") return fail(403, "FORBIDDEN", "Forbidden");
    if (result.code === "CONFLICT") return fail(409, "CONFLICT", "Already a personal strip");
    return fail(400, "INVALID_REQUEST", "Invalid request");
  });
}
