import type { NextRequest } from "next/server";
import { isValidCanvasJson, MAX_CANVAS_JSON_BYTES } from "@/modules/strip";
import type { Json } from "@/core/db";
import { error as fail, uuid, withRouteAuth } from "@/server/http";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ stripId: string }> },
) {
  return withRouteAuth(request, async ({ user, createAdminClient }) => {
    const { stripId } = await params;
    if (
      !uuid(stripId) ||
      !/^application\/json(?:\s*;|\s*$)/i.test(request.headers.get("content-type") ?? "")
    )
      return fail(400, "INVALID_REQUEST", "Invalid request");
    let body: unknown;
    try {
      const raw = await request.text();
      if (raw.length > MAX_CANVAS_JSON_BYTES)
        return fail(400, "INVALID_REQUEST", "Invalid request");
      body = JSON.parse(raw);
    } catch {
      return fail(400, "INVALID_REQUEST", "Invalid request");
    }
    if (!body || typeof body !== "object" || Array.isArray(body))
      return fail(400, "INVALID_REQUEST", "Invalid request");
    const fields = body as Record<string, unknown>;
    const canvas = fields.canvasJson;
    if (
      !Object.keys(fields).length ||
      Object.keys(fields).some((key) => key !== "canvasJson" && key !== "exported") ||
      ("exported" in fields && fields.exported !== true) ||
      ("canvasJson" in fields && !isValidCanvasJson(canvas))
    )
      return fail(400, "INVALID_REQUEST", "Invalid request");
    const admin = createAdminClient();
    const strip = await admin
      .from("strips")
      .select("kind,created_by")
      .eq("id", stripId)
      .maybeSingle();
    if (strip.error) return fail(503, "SERVICE_UNAVAILABLE", "Service unavailable");
    if (!strip.data) return fail(404, "NOT_FOUND", "Not found");
    if (strip.data.kind !== "personal" || strip.data.created_by !== user.id)
      return fail(403, "FORBIDDEN", "Forbidden");
    const path = `strips/${stripId.toLowerCase()}.png`;
    const update: { canvas_json?: NonNullable<Json>; export_path?: string } = {};
    if (canvas && typeof canvas === "object") update.canvas_json = canvas as NonNullable<Json>;
    if (fields.exported === true) {
      const object = await admin.storage.from("media").info(path);
      if (object.error) {
        if (object.error.statusCode === "404" || object.error.status === 404)
          return fail(409, "CONFLICT", "Object not found");
        return fail(503, "SERVICE_UNAVAILABLE", "Service unavailable");
      }
      update.export_path = path;
    }
    const result = await admin
      .from("strips")
      .update(update)
      .eq("id", stripId)
      .eq("kind", "personal")
      .eq("created_by", user.id)
      .select("id,canvas_json,export_path")
      .maybeSingle();
    if (result.error) return fail(503, "SERVICE_UNAVAILABLE", "Service unavailable");
    if (!result.data) return fail(409, "CONFLICT", "Conflict");
    return Response.json({
      stripId: result.data.id,
      canvasJson: result.data.canvas_json,
      exportPath: result.data.export_path,
    });
  });
}

/**
 * Delete one's own copy. The strip of the group it came from, where it still exists, is not shown to
 * the caller any more either; others keep theirs.
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ stripId: string }> },
) {
  return withRouteAuth(request, async ({ user, createAdminClient }) => {
    const { stripId } = await params;
    if (!uuid(stripId)) return fail(400, "INVALID_REQUEST", "Invalid request");
    const admin = createAdminClient();
    const removed = await admin
      .from("strips")
      .delete()
      .eq("id", stripId)
      .eq("kind", "personal")
      .eq("created_by", user.id)
      .select("source_strip_id")
      .maybeSingle();
    if (removed.error) return fail(503, "SERVICE_UNAVAILABLE", "Service unavailable");
    if (!removed.data) return fail(404, "NOT_FOUND", "Not found");
    const source = removed.data.source_strip_id;
    if (source) {
      const hidden = await admin
        .from("strip_owners")
        .update({ hidden_at: new Date().toISOString() })
        .eq("strip_id", source)
        .eq("user_id", user.id);
      // The copy is gone all the same; the original goes by itself after the room ends.
      if (hidden.error) console.error("[strips] could not hide the source strip", hidden.error);
    }
    return Response.json({ ok: true });
  });
}
