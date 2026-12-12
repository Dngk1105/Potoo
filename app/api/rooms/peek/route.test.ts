import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const rpc = vi.fn();
vi.mock("@/server/http/route-auth", () => ({
  withRouteAuth: (_request: NextRequest, handler: (context: unknown) => Promise<Response>) =>
    handler({ user: { id: "actor" }, createAdminClient: () => ({ rpc }) }),
}));
import { POST } from "./route";

const roomId = "12345678-1234-4234-8234-123456789abc";
const request = (body: unknown) =>
  new NextRequest("http://localhost/api/rooms/peek", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
beforeEach(() => rpc.mockReset());

describe("peek room", () => {
  it.each([{}, { pin: "12" }, { roomId: "x" }, { roomId, pin: "123456" }])(
    "refuses %j",
    async (body) => {
      expect((await POST(request(body))).status).toBe(400);
      expect(rpc).not.toHaveBeenCalled();
    },
  );
  it("returns what the prejoin screen needs, for the signed-in user", async () => {
    rpc.mockResolvedValue({ data: { code: "OK", roomId, name: "Tiec" }, error: null });
    const response = await POST(request({ pin: "012345" }));
    expect(await response.json()).toEqual({ roomId, name: "Tiec" });
    expect(rpc).toHaveBeenCalledWith("k405_peek_room", {
      p_actor: "actor",
      p_room_id: null,
      p_pin: "012345",
    });
  });
  it.each([
    ["NOT_FOUND", 404],
    ["RATE_LIMITED", 429],
    ["WHAT", 503],
  ])("maps %s to %i", async (code, status) => {
    rpc.mockResolvedValue({ data: { code }, error: null });
    expect((await POST(request({ roomId }))).status).toBe(status);
  });
});
