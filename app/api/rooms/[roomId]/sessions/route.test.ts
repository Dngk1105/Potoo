import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const rpc = vi.fn();
const db = vi.hoisted(() => ({ settings: {} as object, hostId: "actor", done: 0 }));
vi.mock("server-only", () => ({}));
vi.mock("@/server/http/route-auth", () => ({
  withRouteAuth: (_request: NextRequest, handler: (context: unknown) => Promise<Response>) => {
    const from = (table: string) => {
      const query = {
        select: () => query,
        eq: () => query,
        not: async () => ({ count: db.done, error: null }),
        maybeSingle: async () => ({
          data: { host_id: db.hostId, settings: db.settings },
          error: null,
        }),
      };
      expect(["rooms", "sessions"]).toContain(table);
      return query;
    };
    return handler({ user: { id: "actor" }, createAdminClient: () => ({ rpc, from }) });
  },
}));
import { POST } from "./route";

const roomId = "12345678-1234-4234-8234-123456789abc";
const member = "aaaaaaaa-1234-4234-8234-123456789abc";
const post = (body: unknown = { boothVersion: 2, memberIds: [member] }) =>
  POST(
    new NextRequest("http://localhost/api/rooms/x/sessions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ roomId }) },
  );

beforeEach(() => {
  rpc.mockReset();
  Object.assign(db, { settings: {}, hostId: "actor", done: 0 });
});

describe("start a session", () => {
  it("passes on what the host saw as READY", async () => {
    rpc.mockResolvedValue({ data: { code: "OK", sessionId: member }, error: null });
    const response = await post();
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ sessionId: member });
    expect(rpc).toHaveBeenCalledWith("k407_start_session", {
      p_actor: "actor",
      p_room: roomId,
      p_booth_version: 2,
      p_members: [member],
    });
  });
  it.each([
    ["STALE", 409],
    ["INVALID_DRAFT", 409],
    ["SESSION_LIMIT", 409],
    ["CONFLICT", 409],
    ["FORBIDDEN", 403],
    ["SOMETHING_NEW", 503],
  ])("answers %s with %i", async (code, status) => {
    rpc.mockResolvedValue({ data: { code }, error: null });
    expect((await post()).status).toBe(status);
  });
  it("stops at the room's session limit", async () => {
    Object.assign(db, { settings: { maxSessions: 2 }, done: 2 });
    const response = await post();
    expect(response.status).toBe(409);
    expect((await response.json()).error.code).toBe("SESSION_LIMIT");
    expect(rpc).not.toHaveBeenCalled();
  });
  it("is for the host only", async () => {
    db.hostId = "someone";
    expect((await post()).status).toBe(403);
  });
  it("refuses five people", async () => {
    expect((await post({ boothVersion: 1, memberIds: Array(5).fill(member) })).status).toBe(400);
  });
});
