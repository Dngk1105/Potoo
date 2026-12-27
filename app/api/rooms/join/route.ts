import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { isAnswer, nullable } from "@/server/db";
import { error, jsonObject, uuid, withRouteAuth } from "@/server/http";
import { createServerTiming } from "@/server/performance";

const displayName = z.string().trim().min(1).max(40).optional();
const join = z.union([
  z.strictObject({ roomId: z.string().refine(uuid), displayName }),
  z.strictObject({ pin: z.string().regex(/^\d{6}$/), displayName }),
]);

const FAILURES: Record<string, [status: number, message: string]> = {
  NOT_FOUND: [404, "Not found"],
  CONFLICT: [409, "Room is not open"],
  FORBIDDEN: [403, "Forbidden"],
  ROOM_FULL: [409, "Room is full"],
  RATE_LIMITED: [429, "Too many wrong PINs"],
};

export async function POST(request: NextRequest) {
  const timing = createServerTiming();
  const response = await withRouteAuth(request, async ({ user, createAdminClient }) => {
    const body = join.safeParse(await jsonObject(request));
    if (!body.success) return error(400, "INVALID_REQUEST", "Invalid request");
    const { data, error: dbError } = await timing.database(() =>
      createAdminClient().rpc("k405_join_room", {
        p_actor: user.id,
        p_room_id: nullable("roomId" in body.data ? body.data.roomId : null),
        p_pin: nullable("pin" in body.data ? body.data.pin : null),
        ...(body.data.displayName && { p_display_name: body.data.displayName }),
      }),
    );
    if (dbError || !isAnswer(data)) {
      return error(503, "SERVICE_UNAVAILABLE", "Service unavailable");
    }
    const failure = FAILURES[data.code ?? ""];
    if (failure) return error(failure[0], data.code!, failure[1]);
    if (!uuid(data.roomId)) return error(503, "SERVICE_UNAVAILABLE", "Service unavailable");
    // Not a member yet: the host has to let them in (k405_answer_request).
    if (data.code === "PENDING")
      return NextResponse.json({ roomId: data.roomId, pending: true }, { status: 202 });
    return NextResponse.json({ roomId: data.roomId });
  });
  return timing.finish(response);
}
