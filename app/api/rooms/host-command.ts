import { NextRequest, NextResponse } from "next/server";
import { withRouteAuth } from "../route-auth";
import { liveKitRoomService, realtimeMode } from "../livekit-server";
import { error, jsonObject, uuid } from "./shared";

type Command = "kick" | "block" | "host";
const FUNCTIONS = { kick: "k405_kick", block: "k405_block", host: "k405_transfer_host" } as const;

export function hostCommand(command: Command) {
  return async (request: NextRequest, context: { params: Promise<{ roomId: string }> }) =>
    withRouteAuth(request, async ({ user, createAdminClient }) => {
      const { roomId } = await context.params;
      const body = await jsonObject(request);
      if (!uuid(roomId) || !body || Object.keys(body).length !== 1 || !uuid(body.userId))
        return error(400, "INVALID_REQUEST", "Invalid request");
      const mode = realtimeMode();
      const liveKit = mode === "real" ? liveKitRoomService() : null;
      if (mode === null || (mode === "real" && !liveKit))
        return error(503, "SERVICE_UNAVAILABLE", "Command unavailable");
      const target = body.userId.toLowerCase();
      const { data, error: dbError } = await createAdminClient().rpc(FUNCTIONS[command], {
        p_actor: user.id,
        p_room_id: roomId,
        p_target: target,
      });
      if (dbError || !data || typeof data !== "object")
        return error(503, "SERVICE_UNAVAILABLE", "Service unavailable");
      if (data.code === "NOT_FOUND") return error(404, "NOT_FOUND", "Not found");
      if (data.code === "FORBIDDEN") return error(403, "FORBIDDEN", "Forbidden");
      if (data.code === "CONFLICT") return error(409, "CONFLICT", "Room state conflict");
      if (command !== "host") {
        const done = command === "kick" ? data.kicked : data.blocked;
        if (data.userId !== target || done !== true)
          return error(503, "SERVICE_UNAVAILABLE", "Service unavailable");
        // Both are idempotent, so a failed disconnect returns 503 and the host can retry.
        // The participant_joined webhook also removes a kicked user who reconnects.
        try {
          await liveKit?.remove(roomId, target);
        } catch {
          return error(503, "SERVICE_UNAVAILABLE", "Kick saved, disconnect failed");
        }
        return NextResponse.json({
          userId: target,
          [command === "kick" ? "kicked" : "blocked"]: true,
        });
      }
      if (data.hostId !== target) return error(503, "SERVICE_UNAVAILABLE", "Service unavailable");
      // The DB is already the source of truth and START_SHOT is checked against it, so a failed
      // attribute update only delays the UI; the next participant_joined webhook corrects it.
      if (liveKit) {
        await Promise.allSettled([
          liveKit.setRole(roomId, target, "host"),
          liveKit.setRole(roomId, user.id, "member"),
        ]);
      }
      return NextResponse.json({ hostId: target });
    });
}
