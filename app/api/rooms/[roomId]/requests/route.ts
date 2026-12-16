import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { isAnswer } from "@/server/db";
import { error, jsonObject, uuid, withRouteAuth } from "@/server/http";

const answer = z.strictObject({ userId: z.string().refine(uuid), admit: z.boolean() });

/** The host lets a waiting person in, or turns them away. */
export async function POST(request: NextRequest, context: { params: Promise<{ roomId: string }> }) {
  return withRouteAuth(request, async ({ user, createAdminClient }) => {
    const { roomId } = await context.params;
    const body = answer.safeParse(await jsonObject(request));
    if (!uuid(roomId) || !body.success) return error(400, "INVALID_REQUEST", "Invalid request");
    const { data, error: dbError } = await createAdminClient().rpc("k405_answer_request", {
      p_actor: user.id,
      p_room_id: roomId,
      p_target: body.data.userId,
      p_admit: body.data.admit,
    });
    if (dbError || !isAnswer(data)) return error(503, "SERVICE_UNAVAILABLE", "Service unavailable");
    switch (data.code) {
      case "OK":
        return NextResponse.json({ userId: body.data.userId, admitted: body.data.admit });
      case "NOT_FOUND":
        return error(404, "NOT_FOUND", "Not found");
      case "FORBIDDEN":
        return error(403, "FORBIDDEN", "Forbidden");
      case "CONFLICT":
      case "ROOM_FULL":
        return error(409, data.code, "Room state conflict");
      default:
        return error(503, "SERVICE_UNAVAILABLE", "Service unavailable");
    }
  });
}
