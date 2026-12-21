import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Db } from "@/core/db";
import { shotQueue } from "./storage-queue";
import { createSupabaseStorage } from "./supabase-storage";

const { finish, start } = vi.hoisted(() => ({ finish: vi.fn(), start: vi.fn() }));
vi.mock("../request-timing", () => ({
  startRequestTiming: start,
  responseOutcome: (status: number) => (status >= 500 ? "http_5xx" : "http_4xx"),
}));
vi.mock("../performance", () => ({ reportPerformance: vi.fn() }));
vi.mock("./storage-queue", () => ({ shotQueue: { add: vi.fn(), list: vi.fn(), remove: vi.fn() } }));

const user = "11111111-1111-4111-8111-111111111111";
const sessionId = "33333333-3333-4333-8333-333333333333";
const path = `sessions/${sessionId}/0/${user}.jpg`;
const body = new Blob(["private-image"]);

beforeEach(() => {
  vi.resetAllMocks();
  start.mockReturnValue(finish);
});

afterEach(() => vi.restoreAllMocks());

it.each([
  [{ status: 409, statusCode: "ResourceAlreadyExists" }, "http_4xx"],
  [{ name: "StorageUnknownError", originalError: new TypeError("fetch failed") }, "network_error"],
  [
    { name: "StorageUnknownError", originalError: new DOMException("aborted", "AbortError") },
    "cancelled",
  ],
] as const)("classifies a Storage SDK error without exposing it", async (error, outcome) => {
  const upload = vi.fn().mockResolvedValue({ error });
  const getSession = vi.fn().mockResolvedValue({
    data: { session: { user: { id: user }, access_token: "private-token" } },
    error: null,
  });
  const client = { auth: { getSession }, storage: { from: () => ({ upload }) } } as unknown as Db;
  await createSupabaseStorage(client).upload({ bucket: "media", path, body });
  expect(finish).toHaveBeenCalledWith(outcome);
  expect(finish).toHaveBeenCalledTimes(1);
});

it.each(["before", "after"])(
  "flushes queued uploads when the clock fails %s upload",
  async (when) => {
    const upload = vi.fn().mockResolvedValue({ error: null });
    const getSession = vi.fn().mockResolvedValue({
      data: { session: { user: { id: user }, access_token: "private-token" } },
      error: null,
    });
    const client = { auth: { getSession }, storage: { from: () => ({ upload }) } } as unknown as Db;
    vi.mocked(shotQueue.list).mockResolvedValue([
      { id: "queued", userId: user, bucket: "media", path, body, createdAt: Date.now() },
    ]);
    const clock = vi.spyOn(performance, "now");
    if (when === "after") clock.mockReturnValueOnce(100);
    clock.mockImplementationOnce(() => {
      throw new Error("clock unavailable");
    });
    expect(await createSupabaseStorage(client).flushPending()).toEqual({
      ok: true,
      data: { uploaded: 1, failed: 0 },
    });
    expect(shotQueue.remove).toHaveBeenCalledWith("queued");
  },
);

it("records each actual upload attempt, not queue acceptance", async () => {
  const upload = vi
    .fn()
    .mockResolvedValueOnce({ error: { status: 503 } })
    .mockResolvedValueOnce({ error: null });
  const getSession = vi.fn().mockResolvedValue({
    data: { session: { user: { id: user }, access_token: "private-token" } },
    error: null,
  });
  const client = { auth: { getSession }, storage: { from: () => ({ upload }) } } as unknown as Db;
  vi.mocked(shotQueue.list).mockImplementation(async () => [
    vi.mocked(shotQueue.add).mock.calls[0][0],
  ]);
  const adapter = createSupabaseStorage(client);
  expect(await adapter.upload({ bucket: "media", path, body })).toMatchObject({
    ok: true,
    data: { status: "queued" },
  });
  expect(start).toHaveBeenCalledTimes(1);
  expect(start).toHaveBeenCalledWith("shot_upload");
  expect(finish).toHaveBeenCalledWith("http_5xx");
  expect(await adapter.flushPending()).toEqual({ ok: true, data: { uploaded: 1, failed: 0 } });
  expect(start).toHaveBeenCalledTimes(2);
  expect(finish).toHaveBeenLastCalledWith("ok");
});
