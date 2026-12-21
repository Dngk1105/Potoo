import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { isAnswer } from "@/server/db";
import { error, jsonObject, uuid, withRouteAuth } from "@/server/http";
import { createServerTiming } from "@/server/performance";

const startSession = z.strictObject({
  boothVersion: z.number().int().min(0),
  /** Everyone the host saw as READY. */
  memberIds: z.array(z.guid()).min(1).max(4),
});

const REFUSALS: Record<string, [status: number, message: string]> = {
  INVALID_REQUEST: [400, "Invalid request"],
  NOT_FOUND: [404, "Not found"],
  FORBIDDEN: [403, "Forbidden"],
  CONFLICT: [409, "Room state conflict"],
  STALE: [409, "Frame, mode or people changed"],
  INVALID_DRAFT: [409, "Frame does not suit the people in the room"],
  SESSION_LIMIT: [409, "Session limit reached"],
};

/** Codes besides the usual ones: STALE, INVALID_DRAFT, SESSION_LIMIT. */
export async function POST(request: NextRequest, context: { params: Promise<{ roomId: string }> }) {
  const timing = createServerTiming();
  const response = await withRouteAuth(request, async ({ user, createAdminClient }) => {
    const { roomId } = await context.params;
    const body = startSession.safeParse(await jsonObject(request));
    if (!uuid(roomId) || !body.success) return error(400, "INVALID_REQUEST", "Invalid request");
    const admin = createAdminClient();
    const unavailable = () => error(503, "SERVICE_UNAVAILABLE", "Service unavailable");

    const room = await timing.database(() =>
      admin.from("rooms").select("host_id,settings").eq("id", roomId).maybeSingle(),
    );
    if (room.error) return unavailable();
    // Only the host learns anything more; the function below checks again under a lock.
    if (room.data?.host_id !== user.id) return error(403, "FORBIDDEN", "Forbidden");
    const limit: unknown = (room.data.settings as { maxSessions?: unknown } | null)?.maxSessions;
    if (typeof limit === "number") {
      const done = await timing.database(() =>
        admin
          .from("sessions")
          .select("id", { count: "exact", head: true })
          .eq("room_id", roomId)
          .eq("status", "done")
          .not("strip_draft", "is", null),
      );
      if (done.error) return unavailable();
      if ((done.count ?? 0) >= limit) return error(409, "SESSION_LIMIT", "Session limit reached");
    }

    const { data, error: dbError } = await timing.database(() =>
      admin.rpc("k407_start_session", {
        p_actor: user.id,
        p_room: roomId,
        p_booth_version: body.data.boothVersion,
        p_members: body.data.memberIds,
      }),
    );
    if (dbError || !isAnswer(data)) return unavailable();
    if (data.code === "OK" && uuid(data.sessionId))
      return NextResponse.json({ sessionId: data.sessionId }, { status: 201 });
    const refusal = REFUSALS[data.code ?? ""];
    return refusal ? error(refusal[0], data.code!, refusal[1]) : unavailable();
  });
  return timing.finish(response);
}
