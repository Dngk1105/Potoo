import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dropJobsIfEmpty, reconcileWorkerJoined } from "./livekit-reconcile";

vi.mock("server-only", () => ({}));

const roomId = "00000000-0000-4000-8000-000000000001";
const jobId = "00000000-0000-4000-8000-0000000000e1";
const identity = `worker:${jobId}`;

type Job = { room_id: string; machine_id: string | null; lease_expires_at: string | null } | null;

function fakeDb(job: Job, deletedRows: { id: string }[] = [{ id: jobId }]) {
  const deleted = vi.fn();
  const from = (table: string) => {
    const query = {
      select: () => query,
      eq: () => query,
      maybeSingle: async () => ({ data: table === "worker_jobs" ? job : null, error: null }),
      delete: () => ({
        eq: (column: string, value: string) => {
          deleted(table, column, value);
          return {
            select: async () => ({ data: deletedRows, error: null }),
            then: (resolve: (value: { error: null }) => unknown) =>
              Promise.resolve({ error: null }).then(resolve),
          };
        },
      }),
    };
    return query;
  };
  return { db: { from } as unknown as SupabaseClient, deleted };
}

const liveKit = { remove: vi.fn(), setRole: vi.fn(), identities: vi.fn(), close: vi.fn() };
beforeEach(() => {
  for (const fn of Object.values(liveKit)) fn.mockReset();
});

const inSeconds = (seconds: number) => new Date(Date.now() + seconds * 1000).toISOString();

describe("reconcileWorkerJoined", () => {
  it("keeps a worker whose job is real, in this room and leased", async () => {
    const { db } = fakeDb({ room_id: roomId, machine_id: "m1", lease_expires_at: inSeconds(4) });
    expect(await reconcileWorkerJoined(db, liveKit, { roomId, identity })).toEqual({
      action: "none",
    });
    expect(liveKit.remove).not.toHaveBeenCalled();
  });

  it.each([
    ["has no job", null, identity],
    [
      "has another room's job",
      { room_id: "x", machine_id: "m1", lease_expires_at: inSeconds(4) },
      identity,
    ],
    [
      "has an expired lease",
      { room_id: roomId, machine_id: "m1", lease_expires_at: inSeconds(-1) },
      identity,
    ],
    ["has a free job", { room_id: roomId, machine_id: null, lease_expires_at: null }, identity],
    ["is named like a worker but not by a job id", null, "worker:admin"],
  ])("removes a name that %s", async (_label, job, name) => {
    const { db } = fakeDb(job);
    expect(await reconcileWorkerJoined(db, liveKit, { roomId, identity: name })).toEqual({
      action: "removed",
    });
    expect(liveKit.remove).toHaveBeenCalledWith(roomId, name);
  });
});

describe("dropJobsIfEmpty", () => {
  it("switches off the room's jobs and removes workers from LiveKit when no person is left (G6)", async () => {
    liveKit.identities.mockResolvedValue([]);
    const { db, deleted } = fakeDb(null);
    await dropJobsIfEmpty(db, liveKit, roomId);
    expect(deleted).toHaveBeenCalledWith("worker_jobs", "room_id", roomId);
    expect(liveKit.remove).toHaveBeenCalledWith(roomId, `worker:${jobId}`);
  });

  it("leaves the jobs while somebody is connected", async () => {
    liveKit.identities.mockResolvedValue(["00000000-0000-4000-8000-0000000000a1"]);
    const { db, deleted } = fakeDb(null);
    await dropJobsIfEmpty(db, liveKit, roomId);
    expect(deleted).not.toHaveBeenCalled();
  });
});
