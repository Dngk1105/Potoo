import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
vi.mock("@/server/http/route-auth", () => ({
  withRouteAuth: (_request: NextRequest, handler: (context: unknown) => Promise<Response>) =>
    handler({ user: { id: "actor" }, createAdminClient: () => ({ rpc }) }),
}));
import { POST } from "./route";

function request(body: string) {
  return new NextRequest("http://localhost/api/performance", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });
}

beforeEach(() => rpc.mockReset());

describe("performance measurements", () => {
  it("rejects invalid, oversized and identifying fields before accessing the database", async () => {
    for (const body of [
      "{",
      '{"name":"unknown","value":1}',
      '{"name":"web_lcp","value":-1}',
      '{"name":"web_lcp","value":1,"userId":"actor"}',
      `{ "name": "web_lcp", "value": 1, "extra": "${"x".repeat(512)}" }`,
    ]) {
      expect((await POST(request(body))).status).toBe(400);
    }
    expect(rpc).not.toHaveBeenCalled();
  });

  it("uses the authenticated actor and server environment", async () => {
    rpc.mockResolvedValue({ error: null });
    expect((await POST(request('{"name":"web_lcp","value":123}'))).status).toBe(204);
    expect(rpc).toHaveBeenCalledWith("record_performance_metric", {
      p_actor: "actor",
      p_name: "web_lcp",
      p_value: 123,
      p_environment: "local",
    });
  });

  it.each(["face_detect_ms", "room_signal_interrupt", "room_signal_reconnect_ms"])(
    "accepts the %s measurement",
    async (name) => {
      rpc.mockResolvedValue({ error: null });
      expect((await POST(request(JSON.stringify({ name, value: 12 })))).status).toBe(204);
      expect(rpc).toHaveBeenCalledWith(
        "record_performance_metric",
        expect.objectContaining({ p_name: name }),
      );
    },
  );

  it("reports rate limiting and fails closed on database errors", async () => {
    rpc.mockResolvedValueOnce({ error: { code: "P0001" } });
    rpc.mockResolvedValueOnce({ error: { code: "08006" } });
    expect((await POST(request('{"name":"web_lcp","value":1}'))).status).toBe(429);
    expect((await POST(request('{"name":"web_lcp","value":1}'))).status).toBe(503);
  });
});
