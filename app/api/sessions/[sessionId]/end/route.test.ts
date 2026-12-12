import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/server/http/route-auth", () => ({
  withRouteAuth: (_request: NextRequest, handler: (context: unknown) => Promise<Response>) =>
    handler({ user: { id: "actor" }, createAdminClient: () => ({ rpc }) }),
}));
import { POST } from "./route";
const sessionId = "12345678-1234-4234-8234-123456789abc";
const context = { params: Promise.resolve({ sessionId }) };
const request = (body: unknown) =>
  new NextRequest("http://localhost/api/sessions/x/end", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
describe("end session", () => {
  it("ends the session through the host-checked RPC", async () => {
    rpc.mockResolvedValueOnce({
      data: { code: "OK", sessionId, endedAt: "2026-11-29T00:00:00Z" },
      error: null,
    });
    const response = await POST(request({}), context);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ sessionId, endedAt: "2026-11-29T00:00:00Z" });
    expect(rpc).toHaveBeenCalledWith("k407_end_session", {
      p_actor: "actor",
      p_session: sessionId,
    });
  });
  it.each([
    ["FORBIDDEN", 403],
    ["NOT_FOUND", 404],
  ])("maps %s", async (code, status) => {
    rpc.mockResolvedValueOnce({ data: { code }, error: null });
    expect((await POST(request({}), context)).status).toBe(status);
  });
  it("rejects body fields", async () => {
    rpc.mockClear();
    expect((await POST(request({ x: 1 }), context)).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });
});
