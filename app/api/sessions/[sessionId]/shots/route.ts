import type { NextRequest } from "next/server";
import type { Json } from "@/core/db";
import { error as fail, uuid, withRouteAuth } from "@/server/http";
import { createServerTiming } from "@/server/performance";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  const timing = createServerTiming();
  const response = await withRouteAuth(request, async ({ user, supabase, createAdminClient }) => {
    const { sessionId } = await params;
    if (
      !uuid(sessionId) ||
      !/^application\/json(?:\s*;|\s*$)/i.test(request.headers.get("content-type") ?? "")
    )
      return fail(400, "INVALID_REQUEST", "Invalid request");
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return fail(400, "INVALID_REQUEST", "Invalid request");
    }
    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      Object.keys(body).some((key) => !["round", "attempt", "look"].includes(key)) ||
      !("round" in body) ||
      typeof body.round !== "number" ||
      !Number.isInteger(body.round) ||
      body.round < 0 ||
      body.round > 2147483647 ||
      ("attempt" in body &&
        (typeof body.attempt !== "number" ||
          !Number.isInteger(body.attempt) ||
          body.attempt < 1)) ||
      // The database checks the rest of its shape (shots_look_valid).
      ("look" in body && (!body.look || typeof body.look !== "object"))
    )
      return fail(400, "INVALID_REQUEST", "Invalid request");
    const membership = await timing.database(() =>
      supabase.rpc("is_session_member", { p_session_id: sessionId }),
    );
    if (membership.error) return fail(503, "SERVICE_UNAVAILABLE", "Service unavailable");
    if (membership.data !== true) return fail(403, "FORBIDDEN", "Forbidden");
    // Without an attempt: the old screens (until C11).
    const attempt = "attempt" in body ? (body.attempt as number) : 1;
    const folder = "attempt" in body ? `${body.round}-${attempt}` : `${body.round}`;
    const path = `sessions/${sessionId.toLowerCase()}/${folder}/${user.id}.jpg`;
    const object = await timing.storage(() => createAdminClient().storage.from("media").info(path));
    if (object.error) {
      if (object.error.statusCode === "404" || object.error.status === 404)
        return fail(409, "CONFLICT", "Object not found");
      return fail(503, "SERVICE_UNAVAILABLE", "Service unavailable");
    }
    const existing = await timing.database(() =>
      supabase
        .from("shots")
        .select("id,storage_path")
        .eq("session_id", sessionId)
        .eq("round", body.round as number)
        .eq("attempt", attempt)
        .eq("user_id", user.id)
        .maybeSingle(),
    );
    if (existing.error) return fail(503, "SERVICE_UNAVAILABLE", "Service unavailable");
    if (existing.data)
      return existing.data.storage_path === path
        ? Response.json({ shotId: existing.data.id, storagePath: path })
        : fail(409, "CONFLICT", "Conflict");
    const inserted = await timing.database(() =>
      supabase
        .from("shots")
        .insert({
          session_id: sessionId,
          user_id: user.id,
          round: body.round as number,
          attempt,
          storage_path: path,
          ...("look" in body && { look: body.look as Json }),
        })
        .select("id")
        .single(),
    );
    if (inserted.error) {
      if (inserted.error.code === "23505") {
        const retry = await timing.database(() =>
          supabase
            .from("shots")
            .select("id,storage_path")
            .eq("session_id", sessionId)
            .eq("round", body.round as number)
            .eq("attempt", attempt)
            .eq("user_id", user.id)
            .maybeSingle(),
        );
        if (retry.error) return fail(503, "SERVICE_UNAVAILABLE", "Service unavailable");
        if (retry.data?.storage_path === path)
          return Response.json({ shotId: retry.data.id, storagePath: path });
        return fail(409, "CONFLICT", "Conflict");
      }
      // k407_shot_guard: the session is over, or the host is already taking this round again.
      if (inserted.error.code === "55000") return fail(409, "STALE", "Too late");
      if (inserted.error.code === "23514") return fail(400, "INVALID_REQUEST", "Invalid look");
      if (inserted.error.code === "42501") return fail(403, "FORBIDDEN", "Forbidden");
      return fail(503, "SERVICE_UNAVAILABLE", "Service unavailable");
    }
    return Response.json({ shotId: inserted.data.id, storagePath: path }, { status: 201 });
  });
  return timing.finish(response);
}
