import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { isAnswer } from "@/server/db";
import { error, jsonObject, uuid, withRouteAuth } from "@/server/http";
import { liveKitRoomService } from "@/server/livekit";

export async function POST(request: NextRequest, context: { params: Promise<{ roomId: string }> }) {
  return withRouteAuth(request, async ({ user, createAdminClient }) => {
    const { roomId } = await context.params;
    const body = await jsonObject(request);
    if (!uuid(roomId) || !body || Object.keys(body).length !== 0)
      return error(400, "INVALID_REQUEST", "Invalid request");
    const liveKit = liveKitRoomService();
    if (!liveKit) return error(503, "SERVICE_UNAVAILABLE", "Leave is unavailable");
    const { data, error: dbError } = await createAdminClient().rpc("k405_leave_room", {
      p_actor: user.id,
      p_room_id: roomId,
    });
    if (dbError || !isAnswer(data)) return error(503, "SERVICE_UNAVAILABLE", "Service unavailable");
    if (data.code === "NOT_FOUND") return error(404, "NOT_FOUND", "Not found");
    if (data.code === "FORBIDDEN") return error(403, "FORBIDDEN", "Forbidden");
    if (data.code === "CONFLICT")
      return error(409, "CONFLICT", "Host must transfer before leaving");
    if (data.left !== true) return error(503, "SERVICE_UNAVAILABLE", "Service unavailable");
    // Membership is gone, so a reconnect is refused by the token route and by the webhook.
    // Disconnecting here is a courtesy; the client disconnects itself as well.
    await liveKit.remove(roomId, user.id).catch(() => undefined);
    return NextResponse.json({ left: true });
  });
}
