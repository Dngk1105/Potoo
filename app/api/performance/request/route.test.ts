import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
vi.mock("@/server/http/route-auth", () => ({
  withRouteAuth: (_request: NextRequest, handler: (context: unknown) => Promise<Response>) =>
    handler({ user: { id: "actor" }, createAdminClient: () => ({ rpc }) }),
}));
import { POST } from "./route";

function request(body: string) {
  return new NextRequest("http://localhost/api/performance/request", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });
}

beforeEach(() => rpc.mockReset());

describe("request timing measurements", () => {
  it("rejects unknown, identifying, oversized or inconsistent fields", async () => {
    for (const body of [
      "{",
      '{"operation":"/rooms/private-id","outcome":"ok","clientTotalMs":1}',
      '{"operation":"room_join","outcome":"other","clientTotalMs":1}',
      '{"operation":"room_join","outcome":"ok","clientTotalMs":-1}',
      '{"operation":"room_join","outcome":"ok","clientTotalMs":1e309}',
      '{"operation":"room_join","outcome":"ok","clientTotalMs":3600001}',
      '{"operation":"room_join","outcome":"ok","clientTotalMs":1,"roomId":"private"}',
      '{"operation":"room_join","outcome":"ok","clientTotalMs":1,"authMs":1}',
      `{ "operation":"room_join", "outcome":"ok", "clientTotalMs":1, "extra":"${"x".repeat(1024)}" }`,
    ]) {
      expect((await POST(request(body))).status).toBe(400);
    }
    expect(rpc).not.toHaveBeenCalled();
  });

  it("records the verified actor and server environment, preserving missing phases", async () => {
    rpc.mockResolvedValue({ error: null });
    const body = JSON.stringify({
      operation: "room_join",
      outcome: "ok",
      clientTotalMs: 120,
      serverTotalMs: 90,
      authMs: 10,
      databaseRoundtripMs: 50,
    });
    expect((await POST(request(body))).status).toBe(204);
    expect(rpc).toHaveBeenCalledWith("record_performance_request_timing", {
      p_actor: "actor",
      p_environment: "local",
      p_operation: "room_join",
      p_outcome: "ok",
      p_client_total_ms: 120,
      p_server_total_ms: 90,
      p_auth_ms: 10,
      p_database_roundtrip_ms: 50,
      p_storage_roundtrip_ms: null,
      p_livekit_roundtrip_ms: null,
    });
  });

  it("accepts response processing failures", async () => {
    rpc.mockResolvedValue({ error: null });
    const body = '{"operation":"room_join","outcome":"response_error","clientTotalMs":2}';
    expect((await POST(request(body))).status).toBe(204);
    expect(rpc).toHaveBeenCalledWith(
      "record_performance_request_timing",
      expect.objectContaining({ p_outcome: "response_error" }),
    );
  });

  it("accepts client-only observations", async () => {
    rpc.mockResolvedValue({ error: null });
    expect(
      (
        await POST(
          request('{"operation":"shot_upload","outcome":"network_error","clientTotalMs":2}'),
        )
      ).status,
    ).toBe(204);
    expect(rpc).toHaveBeenCalledWith(
      "record_performance_request_timing",
      expect.objectContaining({
        p_server_total_ms: null,
        p_auth_ms: null,
        p_database_roundtrip_ms: null,
      }),
    );
  });

  it("reports rate limits and fails closed on database errors", async () => {
    const body = '{"operation":"room_join","outcome":"ok","clientTotalMs":1}';
    rpc.mockResolvedValueOnce({ error: { code: "P0001" } });
    rpc.mockResolvedValueOnce({ error: { code: "08006" } });
    expect((await POST(request(body))).status).toBe(429);
    expect((await POST(request(body))).status).toBe(503);
  });
});
