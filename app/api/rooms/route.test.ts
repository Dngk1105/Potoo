import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const rpc = vi.fn();
vi.mock("@/server/http/route-auth", () => ({
  withRouteAuth: (_request: NextRequest, handler: (context: unknown) => Promise<Response>) =>
    handler({ user: { id: "actor" }, createAdminClient: () => ({ rpc }) }),
}));
const liveRoomIds = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("@/server/livekit/room-service", () => ({ liveRoomIds: () => liveRoomIds() }));
import { POST } from "./route";

function request(body: string, contentType = "application/json") {
  return new NextRequest("http://localhost/api/rooms", {
    method: "POST",
    headers: { "content-type": contentType },
    body,
  });
}

beforeEach(() => rpc.mockReset());

describe("create room", () => {
  it("validates the body before accessing the database", async () => {
    for (const value of ["null", "[]", '{"extra":1}', "{"]) {
      expect((await POST(request(value))).status).toBe(400);
    }
    expect((await POST(request("{}", "text/plain"))).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("creates a room and host membership through one RPC", async () => {
    rpc.mockResolvedValue({ data: "room-id", error: null });
    const response = await POST(request("{}"));
    const result = await response.json();
    expect(response.status).toBe(201);
    expect(result.roomId).toBe("room-id");
    expect(result.pin).toMatch(/^\d{6}$/);
    expect(rpc).toHaveBeenCalledWith("k405_create_room", { p_actor: "actor", p_pin: result.pin });
  });

  it("passes the name and settings on", async () => {
    rpc.mockResolvedValue({ data: "room-id", error: null });
    const settings = { approveJoins: true, maxSessions: null, countdownSeconds: 5 };
    expect((await POST(request(JSON.stringify({ name: " Tiec ", settings })))).status).toBe(201);
    expect(rpc.mock.calls[0]?.[1]).toMatchObject({ p_name: "Tiec", p_settings: settings });
  });

  it.each([
    { name: "x".repeat(61) },
    { settings: { approveJoins: true } },
    { settings: { approveJoins: true, maxSessions: 0, countdownSeconds: 5 } },
    { settings: { approveJoins: true, maxSessions: 1, countdownSeconds: 4 } },
    { settings: { approveJoins: "yes", maxSessions: 1, countdownSeconds: 3 } },
  ])("refuses %j", async (body) => {
    expect((await POST(request(JSON.stringify(body)))).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("retries PIN collisions and fails closed for database errors", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { code: "23505" } });
    rpc.mockResolvedValueOnce({ data: "room-id", error: null });
    expect((await POST(request("{}"))).status).toBe(201);
    expect(rpc).toHaveBeenCalledTimes(2);
    rpc.mockReset();
    rpc.mockResolvedValue({ data: null, error: { code: "08006" } });
    const response = await POST(request("{}"));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: { code: "SERVICE_UNAVAILABLE", message: "Service unavailable" },
    });
  });

  it("says the place in line when the system is full", async () => {
    vi.stubEnv("ROOM_CAPACITY", "15");
    liveRoomIds.mockResolvedValue(["live"]);
    rpc.mockResolvedValueOnce({ data: { code: "QUEUED", position: 3 }, error: null });
    const queued = await POST(request("{}"));
    expect(queued.status).toBe(202);
    expect(await queued.json()).toEqual({ position: 3 });
    expect(rpc.mock.calls[0]).toEqual([
      "k405_queue_room",
      expect.objectContaining({ p_actor: "actor", p_capacity: 15, p_live: ["live"] }),
    ]);

    rpc.mockResolvedValueOnce({ data: { code: "OK", roomId: "room-id" }, error: null });
    const created = await POST(request("{}"));
    expect(created.status).toBe(201);
    expect(await created.json()).toMatchObject({ roomId: "room-id" });
    vi.unstubAllEnvs();
  });

  it("limits collision retries", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "23505" } });
    expect((await POST(request("{}"))).status).toBe(503);
    expect(rpc).toHaveBeenCalledTimes(32);
  });
});
