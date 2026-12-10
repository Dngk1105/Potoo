import type { SupabaseClient } from "@supabase/supabase-js";
import type { LiveKitRole, LiveKitRoomService } from "./livekit-server";
import { WORKER_IDENTITY_PREFIX } from "./worker-identity";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const DEFAULT_GRACE_MS = 20_000;

// Brings a LiveKit participant back in line with the DB, which is the source of truth.
// Called from the LiveKit webhook; every step is idempotent so LiveKit retries are safe.

export type ReconcileResult =
  | { action: "removed" }
  | { action: "role"; role: LiveKitRole }
  | { action: "none" }
  | { action: "dropped"; userIds: string[] }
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
    .select("kicked_at,disconnected_at")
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
  if (membership.data.disconnected_at) {
    const cleared = await db
      .from("room_members")
      .update({ disconnected_at: null })
      .eq("room_id", input.roomId)
      .eq("user_id", input.userId);
    if (cleared.error) throw cleared.error;
  }
  // A token issued before a host transfer carries the old role; reset it from the DB.
  const role: LiveKitRole = room.data.host_id === input.userId ? "host" : "member";
  if (input.attributeRole === role) return { action: "none" };
  await liveKit.setRole(input.roomId, input.userId, role);
  return { action: "role", role };
}

type MemberPresenceRow = { user_id: string; disconnected_at: string | null };

async function activeMembers(db: SupabaseClient, roomId: string): Promise<MemberPresenceRow[]> {
  const members = await db
    .from("room_members")
    .select("user_id,disconnected_at")
    .eq("room_id", roomId)
    .is("kicked_at", null)
    .order("created_at", { ascending: true });
  if (members.error) throw members.error;
  return (members.data ?? []) as MemberPresenceRow[];
}

/** People who are in the room according to the DB but not connected to LiveKit. */
export async function absentMembers(
  db: SupabaseClient,
  liveKit: LiveKitRoomService,
  roomId: string,
): Promise<string[]> {
  const rows = await activeMembers(db, roomId);
  const present = new Set(await liveKit.identities(roomId));
  const absent = rows.filter(({ user_id }) => !present.has(user_id));
  const unmarked = absent.filter(({ disconnected_at }) => !disconnected_at).map((r) => r.user_id);
  if (unmarked.length > 0) {
    const stamped = await db
      .from("room_members")
      .update({ disconnected_at: new Date().toISOString() })
      .eq("room_id", roomId)
      .in("user_id", unmarked)
      .is("disconnected_at", null);
    if (stamped.error) throw stamped.error;
  }
  const returned = rows
    .filter(({ user_id, disconnected_at }) => present.has(user_id) && Boolean(disconnected_at))
    .map((r) => r.user_id);
  if (returned.length > 0) {
    const cleared = await db
      .from("room_members")
      .update({ disconnected_at: null })
      .eq("room_id", roomId)
      .in("user_id", returned);
    if (cleared.error) throw cleared.error;
  }
  return absent.map(({ user_id }) => user_id);
}

/**
 * Takes out of the room everyone in `absentBefore` who has stayed disconnected for the full grace
 * period. Their session is cancelled and, if the host is among them, the room gets a new one.
 * Nobody connected at all is left to reconcileFinished: the room stays open for 5 minutes.
 */
export async function dropAbsent(
  db: SupabaseClient,
  liveKit: LiveKitRoomService,
  input: { roomId: string; absentBefore: readonly string[]; graceMs?: number },
): Promise<ReconcileResult> {
  const { roomId } = input;
  const room = await db.from("rooms").select("host_id,status").eq("id", roomId).maybeSingle();
  if (room.error) throw room.error;
  if (!room.data || room.data.status === "ended") return { action: "none" };
  const present = new Set(await liveKit.identities(roomId));
  if (present.size === 0) return { action: "none" };
  const cutoff = Date.now() - (input.graceMs ?? DEFAULT_GRACE_MS);
  const rows = await activeMembers(db, roomId);
  const dropped = rows
    .filter(
      ({ user_id, disconnected_at }) =>
        !present.has(user_id) &&
        input.absentBefore.includes(user_id) &&
        Boolean(disconnected_at) &&
        new Date(disconnected_at!).getTime() <= cutoff,
    )
    .map(({ user_id }) => user_id);

  let hostId: string | null = room.data.host_id;
  for (const userId of dropped) {
    const { data, error } = await db.rpc("k405_drop_member", { p_room_id: roomId, p_user: userId });
    if (error) throw error;
    if (data?.code === "OK") {
      hostId = data.hostId;
      // Close the race where the user reconnected right before k405_drop_member ran.
      await liveKit.remove(roomId, userId);
    }
  }
  // Tells the clients too: they read the room again when a role changes.
  if (hostId && hostId !== room.data.host_id) await liveKit.setRole(roomId, hostId, "host");
  return dropped.length > 0 ? { action: "dropped", userIds: dropped } : { action: "none" };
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

/**
 * A worker machine joined as `worker:{jobId}`. It stays only if that job is real, belongs to this
 * room, and its lease is fresh. Anyone else with that name is removed: a name alone proves nothing.
 */
export async function reconcileWorkerJoined(
  db: SupabaseClient,
  liveKit: LiveKitRoomService,
  input: { roomId: string; identity: string },
): Promise<ReconcileResult> {
  const jobId = input.identity.slice(WORKER_IDENTITY_PREFIX.length).toLowerCase();
  const job = UUID.test(jobId)
    ? await db
        .from("worker_jobs")
        .select("room_id,machine_id,lease_expires_at")
        .eq("id", jobId)
        .maybeSingle()
    : null;
  if (job?.error) throw job.error;
  const live =
    job?.data &&
    job.data.room_id === input.roomId.toLowerCase() &&
    job.data.machine_id !== null &&
    new Date(job.data.lease_expires_at ?? 0).getTime() > Date.now();
  if (live) return { action: "none" };
  await liveKit.remove(input.roomId, input.identity);
  return { action: "removed" };
}

/**
 * Switches off every job of the room once no person is connected. Workers do not count as people,
 * so without this a worker alone would keep the LiveKit room open forever.
 */
export async function dropJobsIfEmpty(
  db: SupabaseClient,
  liveKit: LiveKitRoomService,
  roomId: string,
): Promise<void> {
  if ((await liveKit.identities(roomId)).length > 0) return;
  const { data, error } = await db
    .from("worker_jobs")
    .delete()
    .eq("room_id", roomId.toLowerCase())
    .select("id");
  if (error) throw error;
  for (const row of (data ?? []) as { id: string }[]) {
    await liveKit.remove(roomId, `${WORKER_IDENTITY_PREFIX}${row.id}`);
  }
}
