import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { reconcileFinished, reconcileJoined, reconcileLeft } from "./livekit-reconcile";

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

describe("reconcileLeft", () => {
  const input = { roomId, userId: host };

  it("hands the room to the earliest member still connected", async () => {
    liveKit.identities.mockResolvedValue([late, host]);
    const { db, rpc } = fakeDb(
      { room: { host_id: host, status: "open" }, members: [{ user_id: early }, { user_id: late }] },
      { hostId: late },
    );
    expect(await reconcileLeft(db, liveKit, input)).toEqual({
      action: "host_transferred",
      hostId: late,
    });
    expect(rpc).toHaveBeenCalledWith("k405_transfer_host", {
      p_actor: host,
      p_room_id: roomId,
      p_target: late,
    });
    expect(liveKit.setRole).toHaveBeenCalledWith(roomId, late, "host");
  });

  it("ignores a member who is not the host", async () => {
    const { db, rpc } = fakeDb({ room: { host_id: early, status: "open" } });
    expect(await reconcileLeft(db, liveKit, input)).toEqual({ action: "none" });
    expect(liveKit.identities).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("keeps the host when nobody else is connected", async () => {
    liveKit.identities.mockResolvedValue([]);
    const { db, rpc } = fakeDb({ room: { host_id: host, status: "open" }, members: [] });
    expect(await reconcileLeft(db, liveKit, input)).toEqual({ action: "none" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("does not touch LiveKit when another request already moved the host", async () => {
    liveKit.identities.mockResolvedValue([early]);
    const { db } = fakeDb(
      { room: { host_id: host, status: "open" }, members: [{ user_id: early }] },
      { code: "FORBIDDEN" },
    );
    expect(await reconcileLeft(db, liveKit, input)).toEqual({ action: "none" });
    expect(liveKit.setRole).not.toHaveBeenCalled();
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
