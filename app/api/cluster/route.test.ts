import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

const { authed, tables } = vi.hoisted(() => ({
  authed: { value: true },
  tables: {} as Record<string, unknown[]>,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/server/http/route-auth", () => ({
  withRouteAuth: (
    _request: unknown,
    handler: (context: unknown) => Promise<Response>,
  ): Promise<Response> =>
    authed.value
      ? handler({
          user: { id: "u" },
          createAdminClient: () => ({
            from: (table: string) => ({
              select: () => Promise.resolve({ data: tables[table], error: null }),
            }),
          }),
        })
      : Promise.resolve(Response.json({ error: { code: "UNAUTHENTICATED" } }, { status: 401 })),
}));
import { GET } from "./route";

const get = () => GET(new Request("https://example.test/api/cluster") as unknown as NextRequest);
const iso = (offsetMs: number) => new Date(Date.now() + offsetMs).toISOString();

beforeEach(() => {
  authed.value = true;
  vi.stubEnv("NEXT_PUBLIC_WORKER_ENABLED", "1");
  tables.worker_machines = [
    {
      id: "m1",
      name: "may-A",
      last_seen_at: iso(-2000),
      capacity: 4,
      revoked_at: null,
      key_hash: "f".repeat(64),
    },
    {
      id: "m2",
      name: "may-B",
      last_seen_at: iso(-60_000),
      capacity: 2,
      revoked_at: null,
      key_hash: "e".repeat(64),
    },
  ];
  tables.worker_jobs = [
    {
      id: "abcd1234-0000-4000-8000-000000000001",
      machine_id: "m1",
      lease_expires_at: iso(3000),
      room_id: "R",
      user_id: "U",
    },
    {
      id: "ffff0000-0000-4000-8000-000000000002",
      machine_id: "m2",
      lease_expires_at: iso(-5000),
      room_id: "R",
      user_id: "U2",
    },
  ];
});
afterEach(() => vi.unstubAllEnvs());

describe("GET /api/cluster", () => {
  it("answers 401 when not signed in", async () => {
    authed.value = false;
    expect((await get()).status).toBe(401);
  });

  it("answers 404 while the worker flag is off", async () => {
    vi.stubEnv("NEXT_PUBLIC_WORKER_ENABLED", "");
    expect((await get()).status).toBe(404);
  });

  it("shows online state, counts and 4-character job codes, with a moved job waiting", async () => {
    const body = await (await get()).json();
    expect(body.machines).toEqual([
      {
        name: "may-A",
        online: true,
        capacity: 4,
        jobCount: 1,
        jobs: [{ code: "abcd", waiting: false }],
      },
      { name: "may-B", online: false, capacity: 2, jobCount: 0, jobs: [] },
    ]);
    expect(body.waiting).toEqual([{ code: "ffff", waiting: true }]);
  });

  it("never returns key hashes, ids, room or user ids", async () => {
    const text = JSON.stringify(await (await get()).json());
    for (const forbidden of [
      "key_hash",
      "f".repeat(64),
      "m1",
      "room_id",
      "user_id",
      "abcd1234",
      '"R"',
      '"U"',
    ]) {
      expect(text).not.toContain(forbidden);
    }
  });
});
