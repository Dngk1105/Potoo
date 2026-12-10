import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dropAbsent, reconcileFinished, reconcileJoined } from "./livekit-reconcile";

const roomId = "00000000-0000-4000-8000-000000000001";
const host = "00000000-0000-4000-8000-0000000000a1";
const early = "00000000-0000-4000-8000-0000000000b1";
const late = "00000000-0000-4000-8000-0000000000c1";

type Tables = {
  room: { host_id: string | null; status: string } | null;
  member?: { kicked_at: string | null } | null;
  members?: { user_id: string }[];
};

function fakeDb(tables: Tables, rpcResult: unknown = null) {
  const rpc = vi.fn().mockResolvedValue({ data: rpcResult, error: null });
  const from = (table: string) => {
    const query = {
      select: () => query,
      eq: () => query,
      is: () => query,
      neq: () => query,
      order: async () => ({ data: tables.members ?? [], error: null }),
      maybeSingle: async () => ({
        data: table === "rooms" ? tables.room : (tables.member ?? null),
        error: null,
      }),
    };
    return query;
  };
  return { db: { from, rpc } as unknown as SupabaseClient, rpc };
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

  it("does nothing when the attribute already matches", async () => {
    const { db } = fakeDb({
      room: { host_id: early, status: "open" },
      member: { kicked_at: null },
    });
    expect(await reconcileJoined(db, liveKit, input("host"))).toEqual({ action: "none" });
    expect(liveKit.setRole).not.toHaveBeenCalled();
  });
});

describe("dropAbsent", () => {
  const room = { host_id: host, status: "open" };
  const members = [{ user_id: host }, { user_id: early }, { user_id: late }];
  const run = (db: SupabaseClient, absentBefore: string[]) =>
    dropAbsent(db, liveKit, { roomId, absentBefore });

  it("takes out the host who did not come back and gives the next one the role", async () => {
    liveKit.identities.mockResolvedValue([early, late]);
    const { db, rpc } = fakeDb({ room, members }, { code: "OK", hostId: early });
    expect(await run(db, [host])).toEqual({ action: "dropped", userIds: [host] });
    expect(rpc.mock.calls).toEqual([["k405_drop_member", { p_room_id: roomId, p_user: host }]]);
    expect(liveKit.setRole).toHaveBeenCalledWith(roomId, early, "host");
  });

  it("leaves alone whoever came back in time", async () => {
    liveKit.identities.mockResolvedValue([host, early, late]);
    const { db, rpc } = fakeDb({ room, members });
    expect(await run(db, [host])).toEqual({ action: "none" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("leaves alone whoever was still there 20 seconds ago", async () => {
    liveKit.identities.mockResolvedValue([early]);
    const { db, rpc } = fakeDb({ room, members }, { code: "OK", hostId: host });
    expect(await run(db, [late])).toEqual({ action: "dropped", userIds: [late] });
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(liveKit.setRole).not.toHaveBeenCalled();
  });

  it.each([
    ["an empty room", room, []],
    ["an ended room", { ...room, status: "ended" }, [early]],
  ])("does nothing in %s", async (_label, theRoom, identities) => {
    liveKit.identities.mockResolvedValue(identities);
    const { db, rpc } = fakeDb({ room: theRoom, members });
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
