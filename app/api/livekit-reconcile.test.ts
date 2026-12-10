import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { absentMembers, dropAbsent, reconcileFinished, reconcileJoined } from "./livekit-reconcile";

const roomId = "00000000-0000-4000-8000-000000000001";
const host = "00000000-0000-4000-8000-0000000000a1";
const early = "00000000-0000-4000-8000-0000000000b1";
const late = "00000000-0000-4000-8000-0000000000c1";

type Tables = {
  room: { host_id: string | null; status: string } | null;
  member?: { kicked_at: string | null; disconnected_at?: string | null } | null;
  members?: { user_id: string; disconnected_at?: string | null }[];
};

function fakeDb(tables: Tables, rpcResult: unknown = null) {
  const rpc = vi.fn().mockResolvedValue({ data: rpcResult, error: null });
  const updates: { table: string; patch: Record<string, unknown> }[] = [];
  const from = (table: string) => {
    const query: Record<string, unknown> = {
      select: () => query,
      eq: () => query,
      in: () => query,
      is: () => query,
      neq: () => query,
      update: (patch: Record<string, unknown>) => {
        updates.push({ table, patch });
        return query;
      },
      order: async () => ({ data: tables.members ?? [], error: null }),
      maybeSingle: async () => ({
        data: table === "rooms" ? tables.room : (tables.member ?? null),
        error: null,
      }),
      then: (resolve: (value: { data: null; error: null }) => unknown) =>
        Promise.resolve({ data: null, error: null }).then(resolve),
    };
    return query;
  };
  return { db: { from, rpc } as unknown as SupabaseClient, rpc, updates };
}

const liveKit = { remove: vi.fn(), setRole: vi.fn(), identities: vi.fn(), close: vi.fn() };
beforeEach(() => {
  liveKit.remove.mockReset();
  liveKit.setRole.mockReset();
  liveKit.identities.mockReset();
});

describe("reconcileJoined", () => {
  const input = (attributeRole?: string) => ({ roomId, userId: early, attributeRole });

  it.each([
    ["kicked member", { room: { host_id: host, status: "open" }, member: { kicked_at: "now" } }],
    ["departed member", { room: { host_id: host, status: "open" }, member: null }],
    ["ended room", { room: { host_id: host, status: "ended" }, member: { kicked_at: null } }],
    ["missing room", { room: null, member: null }],
  ])("removes a %s who joins with a still-valid token", async (_label, tables) => {
    const { db } = fakeDb(tables as Tables);
    expect(await reconcileJoined(db, liveKit, input("member"))).toEqual({ action: "removed" });
    expect(liveKit.remove).toHaveBeenCalledWith(roomId, early);
  });

  it("resets a stale host attribute from an old token to the DB role", async () => {
    const { db } = fakeDb({ room: { host_id: host, status: "open" }, member: { kicked_at: null } });
    expect(await reconcileJoined(db, liveKit, input("host"))).toEqual({
      action: "role",
      role: "member",
    });
    expect(liveKit.setRole).toHaveBeenCalledWith(roomId, early, "member");
    expect(liveKit.remove).not.toHaveBeenCalled();
  });

  it("clears disconnected_at when a member returns", async () => {
    const { db, updates } = fakeDb({
      room: { host_id: early, status: "open" },
      member: { kicked_at: null, disconnected_at: "2026-12-10T00:00:00Z" },
    });
    expect(await reconcileJoined(db, liveKit, input("host"))).toEqual({ action: "none" });
    expect(updates).toContainEqual({ table: "room_members", patch: { disconnected_at: null } });
  });

  it("does nothing when the attribute already matches", async () => {
    const { db } = fakeDb({
      room: { host_id: early, status: "open" },
      member: { kicked_at: null, disconnected_at: null },
    });
    expect(await reconcileJoined(db, liveKit, input("host"))).toEqual({ action: "none" });
    expect(liveKit.setRole).not.toHaveBeenCalled();
  });
});

describe("absentMembers", () => {
  it("stamps disconnected_at for newly absent members", async () => {
    liveKit.identities.mockResolvedValue([early]);
    const { db, updates } = fakeDb({
      room: { host_id: host, status: "open" },
      members: [
        { user_id: host, disconnected_at: null },
        { user_id: early, disconnected_at: null },
      ],
    });
    expect(await absentMembers(db, liveKit, roomId)).toEqual([host]);
    expect(
      updates.some(
        (u) => u.table === "room_members" && typeof u.patch.disconnected_at === "string",
      ),
    ).toBe(true);
  });
});

describe("dropAbsent", () => {
  const room = { host_id: host, status: "open" };
  const old = () => new Date(Date.now() - 25_000).toISOString();
  const recent = () => new Date(Date.now() - 1_000).toISOString();
  const members = () => [
    { user_id: host, disconnected_at: old() },
    { user_id: early, disconnected_at: null },
    { user_id: late, disconnected_at: old() },
  ];
  const run = (db: SupabaseClient, absentBefore: string[]) =>
    dropAbsent(db, liveKit, { roomId, absentBefore });

  it("takes out the host who did not come back, removes them from LiveKit, and promotes next host", async () => {
    liveKit.identities.mockResolvedValue([early, late]);
    const { db, rpc } = fakeDb({ room, members: members() }, { code: "OK", hostId: early });
    expect(await run(db, [host])).toEqual({ action: "dropped", userIds: [host] });
    expect(rpc.mock.calls).toEqual([["k405_drop_member", { p_room_id: roomId, p_user: host }]]);
    expect(liveKit.remove).toHaveBeenCalledWith(roomId, host);
    expect(liveKit.setRole).toHaveBeenCalledWith(roomId, early, "host");
  });

  it("does not drop a host who returned and only just started F5 (within 20s)", async () => {
    liveKit.identities.mockResolvedValue([early, late]);
    const { db, rpc } = fakeDb({
      room,
      members: [
        { user_id: host, disconnected_at: recent() },
        { user_id: early, disconnected_at: null },
        { user_id: late, disconnected_at: null },
      ],
    });
    expect(await run(db, [host])).toEqual({ action: "none" });
    expect(rpc).not.toHaveBeenCalled();
    expect(liveKit.remove).not.toHaveBeenCalled();
  });

  it("leaves alone whoever came back in time", async () => {
    liveKit.identities.mockResolvedValue([host, early, late]);
    const { db, rpc } = fakeDb({ room, members: members() });
    expect(await run(db, [host])).toEqual({ action: "none" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("leaves alone whoever was still there 20 seconds ago", async () => {
    liveKit.identities.mockResolvedValue([early]);
    const { db, rpc } = fakeDb({ room, members: members() }, { code: "OK", hostId: host });
    expect(await run(db, [late])).toEqual({ action: "dropped", userIds: [late] });
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(liveKit.remove).toHaveBeenCalledWith(roomId, late);
    expect(liveKit.setRole).not.toHaveBeenCalled();
  });

  it.each([
    ["an empty room", room, []],
    ["an ended room", { ...room, status: "ended" }, [early]],
  ])("does nothing in %s", async (_label, theRoom, identities) => {
    liveKit.identities.mockResolvedValue(identities);
    const { db, rpc } = fakeDb({ room: theRoom, members: members() });
    expect(await run(db, [host, late])).toEqual({ action: "none" });
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("reconcileFinished", () => {
  it("ends the DB room with a null actor", async () => {
    const { db, rpc } = fakeDb({ room: null }, { code: "OK" });
    expect(await reconcileFinished(db, { roomId })).toEqual({ action: "room_ended" });
    expect(rpc).toHaveBeenCalledWith("k407_end_room", { p_actor: null, p_room: roomId });
  });
  it("does nothing for a room that no longer exists", async () => {
    const { db } = fakeDb({ room: null }, { code: "NOT_FOUND" });
    expect(await reconcileFinished(db, { roomId })).toEqual({ action: "none" });
  });
});
