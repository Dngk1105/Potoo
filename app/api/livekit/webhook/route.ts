import { after } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { verifyLiveKitWebhook } from "../../livekit-webhook";
import { liveKitRoomService, type LiveKitRoomService } from "../../livekit-server";
import { isWorkerIdentity } from "../../worker-identity";
import {
  absentMembers,
  dropAbsent,
  dropJobsIfEmpty,
  reconcileWorkerJoined,
  reconcileFinished,
  reconcileJoined,
} from "../../livekit-reconcile";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const error = (status: number, code: string, message: string) =>
  Response.json({ error: { code, message } }, { status });

/** How long someone may be gone (F5, bad network) before they count as having left. */
const GRACE_MS = 20_000;
/** Room for the grace period, which runs after the response. */
export const maxDuration = 60;

async function handleWorker(
  db: SupabaseClient,
  liveKit: LiveKitRoomService,
  eventName: string,
  input: { roomId: string; identity: string },
) {
  if (eventName !== "participant_joined") return Response.json({ ok: true });
  return Response.json({ ok: true, ...(await reconcileWorkerJoined(db, liveKit, input)) });
}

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
  const identity = event.participant?.identity?.toLowerCase() ?? "";
  // Worker machines are not people: they have no room_members row and are checked against their job.
  const isWorker = isWorkerIdentity(identity);
  const userId = identity;
  if (!roomId || !uuid.test(roomId)) return error(400, "INVALID_REQUEST", "Invalid request");
  if (event.event !== "room_finished" && !isWorker && !uuid.test(userId)) {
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
    if (event.event === "room_finished")
      return Response.json({
        ok: true,
        ...(await reconcileFinished(db, { roomId: roomId.toLowerCase() })),
      });
    if (isWorker) return await handleWorker(db, liveKit, event.event, { roomId, identity });
    // On joining too: that finds people whose leaving went unseen while the room was empty.
    const absentBefore = await absentMembers(db, liveKit, roomId);
    const isLeft = event.event === "participant_left";
    if (absentBefore.length > 0 || isLeft)
      after(async () => {
        await new Promise((resolve) => setTimeout(resolve, GRACE_MS));
        if (absentBefore.length > 0) await dropAbsent(db, liveKit, { roomId, absentBefore });
        // Wait the same 20s grace before dropping jobs so a quick F5 keeps the worker alive (G17).
        if (isLeft) await dropJobsIfEmpty(db, liveKit, roomId);
      });
    if (isLeft) return Response.json({ ok: true });
    const result = await reconcileJoined(db, liveKit, {
      roomId,
      userId,
      attributeRole: event.participant?.attributes?.role,
    });
    return Response.json({ ok: true, ...result });
  } catch {
    // Non-2xx makes LiveKit retry the webhook; every step above is idempotent.
    return error(503, "SERVICE_UNAVAILABLE", "Service unavailable");
  }
}
