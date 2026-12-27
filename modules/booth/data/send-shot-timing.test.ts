import { afterEach, expect, it, vi } from "vitest";
import type { StoragePort } from "@/core/contracts";
import { sendShot } from "./send-shot";

const { finish, start } = vi.hoisted(() => ({ finish: vi.fn(), start: vi.fn() }));
vi.mock("@/core/adapters", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/core/adapters")>()),
  reportPerformance: vi.fn(),
  startRequestTiming: start,
  responseOutcome: (status: number) => (status === 409 ? "http_4xx" : "ok"),
}));
const shot = {
  sessionId: "private-session",
  userId: "private-user",
  round: 0,
  attempt: 1,
  image: new Blob(["private-image"]),
  look: { filter: null, face: null, accessories: [] },
};

function storage(): StoragePort {
  return {
    upload: vi.fn().mockResolvedValue({
      ok: true,
      data: { bucket: "media", path: "private-path", status: "queued" },
    }),
    flushPending: vi.fn(),
    dispose: vi.fn(),
    getUrl: vi.fn(),
    remove: vi.fn(),
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("records shot metadata request separately after reading its response", async () => {
  start.mockReturnValue(finish);
  const response = Response.json(
    { shotId: "private-shot", storagePath: "private-path" },
    { status: 201, headers: { "Server-Timing": "server;dur=20, db;dur=5, storage;dur=7" } },
  );
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
  expect(await sendShot(storage(), shot, new AbortController().signal)).toBe(true);
  await vi.waitFor(() => expect(finish).toHaveBeenCalledWith("ok", response));
  expect(start).toHaveBeenCalledOnce();
  expect(start).toHaveBeenCalledWith("shot_record");
});

it.each(["before", "after"])(
  "continues shot upload when the clock fails %s upload",
  async (when) => {
    start.mockReturnValue(finish);
    const clock = vi.spyOn(performance, "now");
    if (when === "after") clock.mockReturnValueOnce(100);
    clock.mockImplementationOnce(() => {
      throw new Error("clock unavailable");
    });
    const port = storage();
    vi.mocked(port.upload).mockResolvedValue({
      ok: true,
      data: { bucket: "media", path: "private-path", status: "uploaded" },
    });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 201 })));
    expect(await sendShot(port, shot, new AbortController().signal)).toBe(true);
    expect(port.upload).toHaveBeenCalledOnce();
  },
);

it("records a stale response as a separate HTTP error", async () => {
  start.mockReturnValue(finish);
  const response = Response.json({ error: { code: "STALE" } }, { status: 409 });
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
  expect(await sendShot(storage(), shot, new AbortController().signal)).toBe(false);
  expect(finish).toHaveBeenCalledWith("http_4xx", response);
});
