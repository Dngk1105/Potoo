import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const rpc = vi.fn();
vi.mock("@/server/http/route-auth", () => ({
  withRouteAuth: (_request: NextRequest, handler: (context: unknown) => Promise<Response>) =>
    handler({ user: { id: "actor" }, createAdminClient: () => ({ rpc }) }),
}));
import { POST } from "./route";

const roomId = "12345678-1234-4234-8234-123456789abc";
const userId = "12345678-1234-4234-8234-123456789abd";
const send = (body: unknown) =>
  POST(
    new NextRequest(`http://localhost/api/rooms/${roomId}/requests`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ roomId }) },
  );
beforeEach(() => rpc.mockReset());

describe("answer a join request", () => {
  it.each([{}, { userId }, { userId: "x", admit: true }, { userId, admit: "yes" }])(
    "refuses %j",
    async (body) => {
      expect((await send(body)).status).toBe(400);
      expect(rpc).not.toHaveBeenCalled();
    },
  );
  it("acts as the signed-in user", async () => {
    rpc.mockResolvedValue({ data: { code: "OK" }, error: null });
    expect((await send({ userId, admit: true })).status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("k405_answer_request", {
      p_actor: "actor",
      p_room_id: roomId,
      p_target: userId,
      p_admit: true,
    });
  });
  it.each([
    ["NOT_FOUND", 404],
    ["FORBIDDEN", 403],
    ["ROOM_FULL", 409],
    ["CONFLICT", 409],
    ["WHAT", 503],
  ])("maps %s to %i", async (code, status) => {
    rpc.mockResolvedValue({ data: { code }, error: null });
    expect((await send({ userId, admit: false })).status).toBe(status);
  });
});
