import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { verify, joined, absent, drop, finished, service, after, workerJoined, dropJobs } =
  vi.hoisted(() => ({
    workerJoined: vi.fn(),
    dropJobs: vi.fn(),
    verify: vi.fn(),
    finished: vi.fn(),
    joined: vi.fn(),
    absent: vi.fn(),
    drop: vi.fn(),
    after: vi.fn(),
    service: vi.fn(),
  }));
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after }));
vi.mock("@/server/livekit/webhook", () => ({ verifyLiveKitWebhook: verify }));
vi.mock("@/server/livekit/room-service", () => ({ liveKitRoomService: service }));
vi.mock("@/server/livekit/reconcile", () => ({
  reconcileJoined: joined,
  absentMembers: absent,
  dropAbsent: drop,
  reconcileFinished: finished,
  reconcileWorkerJoined: workerJoined,
  dropJobsIfEmpty: dropJobs,
}));
import { POST } from "./route";

const id = "00000000-0000-4000-8000-000000000001";
const request = (authorization = "signed") =>
  new Request("https://example.test/api/livekit/webhook", {
    method: "POST",
    headers: authorization ? { authorization } : {},
    body: '{ "raw": true }',
  });

describe("LiveKit webhook route", () => {
  beforeEach(() => {
    vi.stubEnv("LIVEKIT_API_KEY", "key");
    vi.stubEnv("LIVEKIT_API_SECRET", "secret");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
    vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_test");
    service.mockReturnValue({});
    absent.mockResolvedValue([]);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetAllMocks();
  });
  it("verifies the exact raw body before acknowledging other events", async () => {
    verify.mockResolvedValue({ event: "room_started" });
    expect((await POST(request())).status).toBe(200);
    expect(verify).toHaveBeenCalledWith('{ "raw": true }', "signed", "key", "secret");
  });
  it("hands room_finished to the room reconciler without a participant", async () => {
    verify.mockResolvedValue({ event: "room_finished", room: { name: id.toUpperCase() } });
    finished.mockResolvedValue({ action: "room_ended" });
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, action: "room_ended" });
    expect(finished).toHaveBeenCalledWith(expect.anything(), { roomId: id });
  });
  it("validates the room_finished room name", async () => {
    verify.mockResolvedValue({ event: "room_finished", room: { name: "not-a-room" } });
    expect((await POST(request())).status).toBe(400);
  });
  it("rejects absent and invalid signatures", async () => {
    expect((await POST(request(""))).status).toBe(401);
    verify.mockRejectedValue(new Error("invalid"));
    expect((await POST(request())).status).toBe(401);
  });
  it("validates participant_left identifiers", async () => {
    verify.mockResolvedValue({ event: "participant_left", room: { name: id }, participant: {} });
    expect((await POST(request())).status).toBe(400);
  });
  it("drops people who stay away for 20 seconds after someone leaves", async () => {
    verify.mockResolvedValue({
      event: "participant_left",
      room: { name: id },
      participant: { identity: id.toUpperCase() },
    });
    absent.mockResolvedValue([id]);
    expect((await POST(request())).status).toBe(200);
    expect(drop).not.toHaveBeenCalled();

    vi.useFakeTimers();
    const later = after.mock.calls[0]![0]();
    await vi.advanceTimersByTimeAsync(19_000);
    expect(drop).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1000);
    await later;
    vi.useRealTimers();
    expect(drop).toHaveBeenCalledWith(expect.anything(), {}, { roomId: id, absentBefore: [id] });
  });
  it("passes the current role attribute to the join reconciler", async () => {
    verify.mockResolvedValue({
      event: "participant_joined",
      room: { name: id },
      participant: { identity: id, attributes: { role: "host" } },
    });
    joined.mockResolvedValue({ action: "removed" });
    expect(await (await POST(request())).json()).toEqual({ ok: true, action: "removed" });
    expect(joined).toHaveBeenCalledWith(
      expect.anything(),
      {},
      {
        roomId: id,
        userId: id,
        attributeRole: "host",
      },
    );
  });
  it("asks LiveKit to retry when reconciliation fails or config is missing", async () => {
    verify.mockResolvedValue({
      event: "participant_joined",
      room: { name: id },
      participant: { identity: id },
    });
    joined.mockRejectedValue(new Error("db down"));
    expect((await POST(request())).status).toBe(503);
    service.mockReturnValue(null);
    expect((await POST(request())).status).toBe(503);
  });
  it("checks a joining worker against its job instead of room_members", async () => {
    verify.mockResolvedValue({
      event: "participant_joined",
      room: { name: id },
      participant: { identity: "worker:00000000-0000-4000-8000-0000000000e1" },
    });
    workerJoined.mockResolvedValue({ action: "removed" });
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, action: "removed" });
    expect(workerJoined).toHaveBeenCalledWith(expect.anything(), expect.anything(), {
      roomId: id,
      identity: "worker:00000000-0000-4000-8000-0000000000e1",
    });
    expect(joined).not.toHaveBeenCalled();
    expect(absent).not.toHaveBeenCalled();
  });

  it("ignores a worker leaving", async () => {
    verify.mockResolvedValue({
      event: "participant_left",
      room: { name: id },
      participant: { identity: "worker:00000000-0000-4000-8000-0000000000e1" },
    });
    expect((await POST(request())).status).toBe(200);
    expect(dropJobs).not.toHaveBeenCalled();
    expect(absent).not.toHaveBeenCalled();
  });

  it("waits 20 seconds before switching jobs off when a person leaves (G17)", async () => {
    verify.mockResolvedValue({
      event: "participant_left",
      room: { name: id },
      participant: { identity: id },
    });
    expect((await POST(request())).status).toBe(200);
    expect(dropJobs).not.toHaveBeenCalled();

    vi.useFakeTimers();
    const later = after.mock.calls[0]![0]();
    await vi.advanceTimersByTimeAsync(19_000);
    expect(dropJobs).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1000);
    await later;
    vi.useRealTimers();
    expect(dropJobs).toHaveBeenCalledWith(expect.anything(), expect.anything(), id);
  });
});
