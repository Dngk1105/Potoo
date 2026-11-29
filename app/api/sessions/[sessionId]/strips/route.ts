import { NextRequest } from "next/server";
import { withRouteAuth } from "../../../route-auth";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fail = (status: number, code: string, message: string) =>
  Response.json({ error: { code, message } }, { status });

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  return withRouteAuth(request, async ({ user, createAdminClient }) => {
    const { sessionId } = await params;
    if (
      !uuid.test(sessionId) ||
      !/^application\/json(?:\s*;|\s*$)/i.test(request.headers.get("content-type") ?? "")
    ) {
      return fail(400, "INVALID_REQUEST", "Invalid request");
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return fail(400, "INVALID_REQUEST", "Invalid request");
    }
    if (!body || typeof body !== "object" || Array.isArray(body))
      return fail(400, "INVALID_REQUEST", "Invalid request");
    const fields = body as Record<string, unknown>;
    const canvas = fields.canvasJson;
    const validCanvas =
      !!canvas && typeof canvas === "object" && !Array.isArray(canvas) && "version" in canvas;
    const uuidList = (value: unknown, max: number): value is string[] =>
      Array.isArray(value) &&
      value.length > 0 &&
      value.length <= max &&
      value.every((item) => typeof item === "string" && uuid.test(item)) &&
      new Set(value.map((item: string) => item.toLowerCase())).size === value.length;
    if (Object.keys(fields).length !== 3 || !validCanvas)
      return fail(400, "INVALID_REQUEST", "Invalid request");

    if (fields.kind === "shared") {
      // Owners are derived from the shots in the strip (strip_shots), never from client input.
      if (!uuidList(fields.shotIds, 64)) return fail(400, "INVALID_REQUEST", "Invalid request");
      const { data, error } = await createAdminClient().rpc("k406_create_shared_strip", {
        p_actor: user.id,
        p_session: sessionId,
        p_canvas: canvas,
        p_shot_ids: fields.shotIds.map((id) => id.toLowerCase()),
      });
      if (error || !data || typeof data !== "object")
        return fail(503, "SERVICE_UNAVAILABLE", "Service unavailable");
      if (data.code === "INVALID_REQUEST") return fail(400, "INVALID_REQUEST", "Invalid request");
      if (data.code === "NOT_FOUND") return fail(404, "NOT_FOUND", "Not found");
      if (data.code === "FORBIDDEN") return fail(403, "FORBIDDEN", "Forbidden");
      if (
        data.code !== "OK" ||
        typeof data.stripId !== "string" ||
        !uuid.test(data.stripId) ||
        !Array.isArray(data.ownerIds)
      )
        return fail(503, "SERVICE_UNAVAILABLE", "Service unavailable");
      return Response.json({ stripId: data.stripId, ownerIds: data.ownerIds }, { status: 201 });
    }

    const owners = fields.ownerIds;
    if (
      fields.kind !== "personal" ||
      !uuidList(owners, 1) ||
      owners[0].toLowerCase() !== user.id.toLowerCase()
    )
      return fail(400, "INVALID_REQUEST", "Invalid request");
    const { data, error } = await createAdminClient().rpc("k406_create_personal_strip", {
      p_actor: user.id,
      p_session: sessionId,
      p_canvas: canvas,
    });
    if (error?.code === "42501") return fail(403, "FORBIDDEN", "Forbidden");
    if (error || typeof data !== "string")
      return fail(503, "SERVICE_UNAVAILABLE", "Service unavailable");
    return Response.json({ stripId: data, ownerIds: [user.id] }, { status: 201 });
  });
}
