import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
const rpc = vi.fn();
const lk = vi.hoisted(() => ({
  remove: vi.fn(),
  setRole: vi.fn(),
  identities: vi.fn(),
  close: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("../../../livekit-server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../livekit-server")>();
  return { ...actual, liveKitRoomService: () => (actual.liveKitConfig() ? lk : null) };
});
vi.mock("../../../route-auth", () => ({
  withRouteAuth: (_request: NextRequest, handler: (context: unknown) => Promise<Response>) =>
    handler({ user: { id: "actor" }, createAdminClient: () => ({ rpc }) }),
}));
import { POST } from "./route";
const roomId = "12345678-1234-4234-8234-123456789abc";
const context = { params: Promise.resolve({ roomId }) };
const request = (body: unknown) =>
  new NextRequest("http://localhost/api/rooms/x/end", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
beforeEach(() => {
  rpc.mockReset();
  lk.close.mockReset();
  vi.stubEnv("REALTIME_ADAPTER", "real");
  vi.stubEnv("NEXT_PUBLIC_LIVEKIT_URL", "ws://localhost:7880");
  vi.stubEnv("LIVEKIT_API_KEY", "k");
  vi.stubEnv("LIVEKIT_API_SECRET", "s");
});
afterEach(() => vi.unstubAllEnvs());
describe("end room", () => {
  it("ends the room in the DB, then closes the LiveKit room", async () => {
    rpc.mockResolvedValue({ data: { code: "OK" }, error: null });
    const response = await POST(request({}), context);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ roomId, status: "ended" });
    expect(rpc).toHaveBeenCalledWith("k407_end_room", { p_actor: "actor", p_room: roomId });
    expect(lk.close).toHaveBeenCalledWith(roomId);
  });
  it("returns 503 for a retry when LiveKit cannot close the room", async () => {
    rpc.mockResolvedValue({ data: { code: "OK" }, error: null });
    lk.close.mockRejectedValue(new Error("down"));
    expect((await POST(request({}), context)).status).toBe(503);
  });
  it.each([
    ["FORBIDDEN", 403],
    ["NOT_FOUND", 404],
  ])("maps %s without closing LiveKit", async (code, status) => {
    rpc.mockResolvedValue({ data: { code }, error: null });
    expect((await POST(request({}), context)).status).toBe(status);
    expect(lk.close).not.toHaveBeenCalled();
  });
  it("rejects body fields and missing realtime config", async () => {
    expect((await POST(request({ x: 1 }), context)).status).toBe(400);
    vi.stubEnv("REALTIME_ADAPTER", "invalid");
    expect((await POST(request({}), context)).status).toBe(503);
    expect(rpc).not.toHaveBeenCalled();
  });
});
