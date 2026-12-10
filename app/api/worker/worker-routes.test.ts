import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { rpc, lookup, jobsOf, removeFromRoom } = vi.hoisted(() => ({
  rpc: vi.fn(),
  lookup: vi.fn(),
  jobsOf: vi.fn(),
  removeFromRoom: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    rpc,
    from: () => {
      const query = {
        select: () => query,
        eq: (column: string, value: string) => (column === "machine_id" ? jobsOf(value) : query),
        is: () => query,
        limit: () => query,
        maybeSingle: lookup,
      };
      return query;
    },
  }),
}));
vi.mock("livekit-server-sdk", async (original) => ({
  ...(await original<typeof import("livekit-server-sdk")>()),
  RoomServiceClient: class {
    removeParticipant = removeFromRoom;
  },
}));
import { POST as claim } from "./claim/route";
import { POST as renew } from "./jobs/[id]/renew/route";
import { POST as release } from "./jobs/[id]/release/route";

const jobId = "00000000-0000-4000-8000-0000000000e1";
const post = (url: string, body: unknown, key: string | null = "wk_test") =>
  new Request(`https://example.test${url}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(key ? { authorization: `Bearer ${key}` } : {}),
    },
    body: JSON.stringify(body),
  });
const params = { params: Promise.resolve({ id: jobId }) };

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_WORKER_ENABLED", "1");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.example.test");
  vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_test");
  vi.stubEnv("NEXT_PUBLIC_LIVEKIT_URL", "wss://lk.example.test");
  vi.stubEnv("LIVEKIT_API_KEY", "key");
  vi.stubEnv("LIVEKIT_API_SECRET", "secret".repeat(8));
  lookup.mockResolvedValue({ data: { id: "machine-1" }, error: null });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("POST /api/worker/claim", () => {
  const ask = (body: unknown = { version: 1, capacity: 2, running: [] }, key?: string | null) =>
    claim(post("/api/worker/claim", body, key));

  it("rejects a missing or unknown key", async () => {
    expect((await ask(undefined, null)).status).toBe(401);
    lookup.mockResolvedValue({ data: null, error: null });
    expect((await ask()).status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("rejects an old worker with 426 and a malformed body with 400", async () => {
    expect((await ask({ version: 0, capacity: 1, running: [] })).status).toBe(426);
    expect((await ask({ version: 1, capacity: -1, running: [] })).status).toBe(400);
    expect((await ask("nope")).status).toBe(400);
  });

  it("answers 204 and skips claiming when NEXT_PUBLIC_WORKER_ENABLED is off (G4)", async () => {
    vi.stubEnv("NEXT_PUBLIC_WORKER_ENABLED", "");
    const response = await ask();
    expect(response.status).toBe(204);
    expect(response.headers.get("Retry-After")).toBe("10");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("asks a free worker back soon while another machine has a job", async () => {
    rpc.mockResolvedValue({ data: { code: "NONE" }, error: null });
    const response = await ask();
    expect(response.status).toBe(204);
    expect(response.headers.get("Retry-After")).toBe("1");
  });

  it("answers 204 with Retry-After when there is no job", async () => {
    lookup.mockResolvedValueOnce({ data: { id: "machine-1" }, error: null });
    lookup.mockResolvedValueOnce({ data: null, error: null });
    rpc.mockResolvedValue({ data: { code: "NONE" }, error: null });
    const response = await ask();
    expect(response.status).toBe(204);
    expect(response.headers.get("Retry-After")).toBe("10");
    expect(rpc).toHaveBeenCalledWith("k408_worker_claim", {
      p_machine: "machine-1",
      p_capacity: 2,
    });
  });

  it("hands out the job with a token that names the job", async () => {
    rpc.mockResolvedValue({
      data: { code: "OK", jobId, roomId: "00000000-0000-4000-8000-000000000001", userId: "u1" },
      error: null,
    });
    const response = await ask();
    expect(response.status).toBe(200);
    const { job } = await response.json();
    expect(job).toMatchObject({
      id: jobId,
      userId: "u1",
      livekitUrl: "wss://lk.example.test",
      leaseSeconds: 5,
      accessories: [],
    });
    expect(JSON.parse(atob(job.token.split(".")[1])).sub).toBe(`worker:${jobId}`);
  });
});

describe("worker job routes", () => {
  it("renew returns 410 immediately when NEXT_PUBLIC_WORKER_ENABLED is off (G4)", async () => {
    vi.stubEnv("NEXT_PUBLIC_WORKER_ENABLED", "");
    expect((await renew(post(`/api/worker/jobs/${jobId}/renew`, {}), params)).status).toBe(410);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("renew returns the new expiry, or 410 when the job is gone", async () => {
    rpc.mockResolvedValue({ data: "2026-12-10T10:00:05Z", error: null });
    const ok = await renew(post(`/api/worker/jobs/${jobId}/renew`, {}), params);
    expect(await ok.json()).toEqual({ leaseExpiresAt: "2026-12-10T10:00:05Z" });
    rpc.mockResolvedValue({ data: null, error: null });
    expect((await renew(post(`/api/worker/jobs/${jobId}/renew`, {}), params)).status).toBe(410);
  });

  it("renew and release refuse a bad key and a bad job id", async () => {
    expect((await renew(post("/x", {}, null), params)).status).toBe(401);
    const bad = { params: Promise.resolve({ id: "not-a-uuid" }) };
    expect((await release(post("/x", { reason: "stop" }), bad)).status).toBe(400);
  });

  it("takes a machine with a revoked key out of the room and frees its job (G6)", async () => {
    const roomId = "00000000-0000-4000-8000-000000000001";
    lookup.mockResolvedValue({
      data: { id: "machine-1", revoked_at: "2026-12-10T10:00:00Z" },
      error: null,
    });
    jobsOf.mockResolvedValue({ data: [{ id: jobId, room_id: roomId }], error: null });
    removeFromRoom.mockResolvedValue(undefined);
    rpc.mockResolvedValue({ data: null, error: null });
    expect((await renew(post("/x", {}), params)).status).toBe(401);
    expect(jobsOf).toHaveBeenCalledWith("machine-1");
    expect(removeFromRoom).toHaveBeenCalledWith(roomId, `worker:${jobId}`);
    expect(rpc).toHaveBeenCalledWith("k408_worker_release", {
      p_machine: "machine-1",
      p_job: jobId,
    });
    expect(rpc).not.toHaveBeenCalledWith("k408_worker_renew", expect.anything());
  });

  it("release gives the job back and answers 204", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    const response = await release(post(`/x`, { reason: "shutdown" }), params);
    expect(response.status).toBe(204);
    expect(rpc).toHaveBeenCalledWith("k408_worker_release", {
      p_machine: "machine-1",
      p_job: jobId,
    });
  });
});
