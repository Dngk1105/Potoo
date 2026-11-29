import { createClient } from "@supabase/supabase-js";
import { verifyLiveKitWebhook } from "../../livekit-webhook";
import { liveKitRoomService } from "../../livekit-server";
import { reconcileFinished, reconcileJoined, reconcileLeft } from "../../livekit-reconcile";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const error = (status: number, code: string, message: string) =>
  Response.json({ error: { code, message } }, { status });

export async function POST(request: Request) {
  const authorization = request.headers.get("authorization");
  if (!authorization) return error(401, "UNAUTHENTICATED", "Unauthorized");
  const key = process.env.LIVEKIT_API_KEY;
  const secret = process.env.LIVEKIT_API_SECRET;
  if (!key || !secret) return error(503, "SERVICE_UNAVAILABLE", "Service unavailable");
  let event;
  try {
    event = await verifyLiveKitWebhook(await request.text(), authorization, key, secret);
  } catch {
    return error(401, "UNAUTHENTICATED", "Unauthorized");
  }
  if (!event.event) return error(400, "INVALID_REQUEST", "Invalid request");
  const handled = ["participant_left", "participant_joined", "room_finished"];
  if (!handled.includes(event.event)) return Response.json({ ok: true });
  const roomId = event.room?.name;
  const userId = event.participant?.identity?.toLowerCase() ?? "";
  if (!roomId || !uuid.test(roomId)) return error(400, "INVALID_REQUEST", "Invalid request");
  if (event.event !== "room_finished" && !uuid.test(userId)) {
    return error(400, "INVALID_REQUEST", "Invalid request");
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const dbSecret = process.env.SUPABASE_SECRET_KEY;
  const liveKit = liveKitRoomService();
  if (!url || !dbSecret || !liveKit)
    return error(503, "SERVICE_UNAVAILABLE", "Service unavailable");
  const db = createClient(url, dbSecret, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  try {
    const result =
      event.event === "room_finished"
        ? await reconcileFinished(db, { roomId: roomId.toLowerCase() })
        : event.event === "participant_joined"
          ? await reconcileJoined(db, liveKit, {
              roomId,
              userId,
              attributeRole: event.participant?.attributes?.role,
            })
          : await reconcileLeft(db, liveKit, { roomId, userId });
    return Response.json({ ok: true, ...result });
  } catch {
    // Non-2xx makes LiveKit retry the webhook; every step above is idempotent.
    return error(503, "SERVICE_UNAVAILABLE", "Service unavailable");
  }
}
