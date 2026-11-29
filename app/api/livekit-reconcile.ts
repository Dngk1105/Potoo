import type { SupabaseClient } from "@supabase/supabase-js";
import type { LiveKitRole, LiveKitRoomService } from "./livekit-server";

// Brings a LiveKit participant back in line with the DB, which is the source of truth.
// Called from the LiveKit webhook; every step is idempotent so LiveKit retries are safe.

export type ReconcileResult =
  | { action: "removed" }
  | { action: "role"; role: LiveKitRole }
  | { action: "none" }
  | { action: "host_transferred"; hostId: string }
  | { action: "room_ended" };

export async function reconcileJoined(
  db: SupabaseClient,
  liveKit: LiveKitRoomService,
  input: { roomId: string; userId: string; attributeRole: string | undefined },
): Promise<ReconcileResult> {
  const room = await db.from("rooms").select("host_id,status").eq("id", input.roomId).maybeSingle();
  if (room.error) throw room.error;
  const membership = await db
    .from("room_members")
    .select("kicked_at")
    .eq("room_id", input.roomId)
    .eq("user_id", input.userId)
    .maybeSingle();
  if (membership.error) throw membership.error;
  // A kicked or departed user can still hold an unexpired token; remove them on join.
  if (
    !room.data ||
    room.data.status === "ended" ||
    !membership.data ||
    membership.data.kicked_at !== null
  ) {
    await liveKit.remove(input.roomId, input.userId);
    return { action: "removed" };
  }
  // A token issued before a host transfer carries the old role; reset it from the DB.
  const role: LiveKitRole = room.data.host_id === input.userId ? "host" : "member";
  if (input.attributeRole === role) return { action: "none" };
  await liveKit.setRole(input.roomId, input.userId, role);
  return { action: "role", role };
}

export async function reconcileLeft(
  db: SupabaseClient,
  liveKit: LiveKitRoomService,
  input: { roomId: string; userId: string },
): Promise<ReconcileResult> {
  const room = await db.from("rooms").select("host_id,status").eq("id", input.roomId).maybeSingle();
  if (room.error) throw room.error;
  if (!room.data || room.data.status === "ended" || room.data.host_id !== input.userId)
    return { action: "none" };

  // Hand the room to the earliest member who is still connected (docs/design/realtime.md, section 3).
  const present = new Set(await liveKit.identities(input.roomId));
  present.delete(input.userId);
  if (present.size === 0) return { action: "none" };
  const members = await db
    .from("room_members")
    .select("user_id")
    .eq("room_id", input.roomId)
    .is("kicked_at", null)
    .neq("user_id", input.userId)
    .order("created_at", { ascending: true });
  if (members.error) throw members.error;
  const next = (members.data ?? []).find((m) => present.has(m.user_id))?.user_id;
  if (!next) return { action: "none" };

  const { data, error } = await db.rpc("k405_transfer_host", {
    p_actor: input.userId,
    p_room_id: input.roomId,
    p_target: next,
  });
  if (error) throw error;
  // CONFLICT or FORBIDDEN means another request already changed the host; nothing to do.
  if (!data || data.hostId !== next) return { action: "none" };
  await liveKit.setRole(input.roomId, next, "host");
  return { action: "host_transferred", hostId: next };
}

// LiveKit sends room_finished after the room has been empty for its empty timeout.
// The DB room and its open sessions end with it (docs/modules/server-api/api.md, K4-07).
export async function reconcileFinished(
  db: SupabaseClient,
  input: { roomId: string },
): Promise<ReconcileResult> {
  const { data, error } = await db.rpc("k407_end_room", { p_actor: null, p_room: input.roomId });
  if (error) throw error;
  // NOT_FOUND: the room was deleted; nothing left to end.
  if (!data || data.code !== "OK") return { action: "none" };
  return { action: "room_ended" };
}
