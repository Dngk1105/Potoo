import { NextRequest, NextResponse } from "next/server";
import { withRouteAuth } from "../../../route-auth";
import { error, jsonObject, uuid } from "../../shared";
import { liveKitRoomService, realtimeMode } from "../../../livekit-server";

// Host ends the room: DB status `ended`, open sessions get `ended_at`, LiveKit room is closed.
export async function POST(request: NextRequest, context: { params: Promise<{ roomId: string }> }) {
  return withRouteAuth(request, async ({ user, createAdminClient }) => {
    const { roomId } = await context.params;
    const body = await jsonObject(request);
    if (!uuid(roomId) || !body || Object.keys(body).length !== 0)
      return error(400, "INVALID_REQUEST", "Invalid request");
    const mode = realtimeMode();
    const liveKit = mode === "real" ? liveKitRoomService() : null;
    if (mode === null || (mode === "real" && !liveKit))
      return error(503, "SERVICE_UNAVAILABLE", "Command unavailable");
    const { data, error: dbError } = await createAdminClient().rpc("k407_end_room", {
      p_actor: user.id,
      p_room: roomId.toLowerCase(),
    });
    if (dbError || !data || typeof data !== "object")
      return error(503, "SERVICE_UNAVAILABLE", "Service unavailable");
    if (data.code === "NOT_FOUND") return error(404, "NOT_FOUND", "Not found");
    if (data.code === "FORBIDDEN") return error(403, "FORBIDDEN", "Forbidden");
    if (data.code !== "OK") return error(503, "SERVICE_UNAVAILABLE", "Service unavailable");
    // The DB already refuses tokens for an ended room and the join webhook removes anyone who
    // reconnects, so a failed close returns 503 for a retry; ending again is idempotent.
    try {
      await liveKit?.close(roomId);
    } catch {
      return error(503, "SERVICE_UNAVAILABLE", "Room ended, disconnect failed");
    }
    return NextResponse.json({ roomId: roomId.toLowerCase(), status: "ended" });
  });
}
