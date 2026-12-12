import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

const { rpc, remove } = vi.hoisted(() => ({ rpc: vi.fn(), remove: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/server/livekit/room-service", () => ({
  liveKitRoomService: () => ({ remove }),
}));
vi.mock("@/server/http/route-auth", () => ({
  withRouteAuth: (
    _request: unknown,
    handler: (context: unknown) => Promise<Response>,
  ): Promise<Response> => handler({ user: { id: "user-1" }, createAdminClient: () => ({ rpc }) }),
}));
import { POST } from "./route";

const roomId = "00000000-0000-4000-8000-000000000001";
const call = (body: unknown, id = roomId) =>
  POST(
    new Request("https://example.test/x", {
      method: "POST",
      body: JSON.stringify(body),
    }) as unknown as NextRequest,
    { params: Promise.resolve({ roomId: id }) },
  );

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_WORKER_ENABLED", "1");
  vi.stubEnv("WORKER_MAX_JOBS", "3");
  rpc.mockResolvedValue({ data: { code: "OK", jobId: "j" }, error: null });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("POST /api/rooms/{roomId}/processing", () => {
  it("asks for the caller's own job only, with the configured cap", async () => {
    expect((await call({ enabled: true })).status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("k408_set_processing", {
      p_room: roomId,
      p_user: "user-1",
      p_enabled: true,
      p_max_jobs: 3,
    });
  });

  it("refuses to switch on while the feature flag is off, but still lets people switch off", async () => {
    vi.stubEnv("NEXT_PUBLIC_WORKER_ENABLED", "");
    expect((await call({ enabled: true })).status).toBe(409);
    expect((await call({ enabled: false })).status).toBe(200);
  });

  it("removes worker:{jobId} from LiveKit when switched off (G6)", async () => {
    rpc.mockResolvedValue({ data: { code: "OK", jobId: "job-9" }, error: null });
    expect((await call({ enabled: false })).status).toBe(200);
    expect(remove).toHaveBeenCalledWith(roomId, "worker:job-9");
  });

  it("maps the database answers", async () => {
    rpc.mockResolvedValue({ data: { code: "NOT_MEMBER" }, error: null });
    expect((await call({ enabled: true })).status).toBe(403);
    rpc.mockResolvedValue({ data: { code: "FULL" }, error: null });
    expect((await call({ enabled: true })).status).toBe(409);
    rpc.mockResolvedValue({ data: null, error: { message: "down" } });
    expect((await call({ enabled: true })).status).toBe(503);
  });

  it("rejects a bad body or room id", async () => {
    expect((await call({ enabled: "yes" })).status).toBe(400);
    expect((await call({ enabled: true }, "nope")).status).toBe(400);
  });
});
