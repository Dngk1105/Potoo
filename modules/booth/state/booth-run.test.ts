import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { RoomEventPayloads } from "@/core/contracts";
import { createDraft } from "@/modules/strip";
import type { LoadedSession } from "../data/session";
import { createBoothRun } from "./booth-run";

type StartShot = RoomEventPayloads["START_SHOT"];

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeSession(mode: "shared" | "turns", shooter: string): LoadedSession {
  const frame = {
    version: 1 as const,
    width: 600,
    height: 900,
    overlay: "",
    slots:
      mode === "turns"
        ? [
            { x: 0, y: 0, width: 600, height: 450, radius: 0 },
            { x: 0, y: 450, width: 600, height: 450, radius: 0 },
          ]
        : [{ x: 0, y: 0, width: 600, height: 900, radius: 0 }],
  };
  const order = shooter === "me" ? ["me", "other"] : ["other", "me"];
  const doc = createDraft(frame, order, mode);
  return {
    id: "ses-1",
    status: "running",
    rounds: doc.rounds,
    memberIds: ["me", "other"],
    shots: [],
    paths: [],
    stripId: null,
    doc,
  };
}

function setup(fetchSession: () => Promise<LoadedSession>) {
  let fireStartShot: ((payload: StartShot) => void) | null = null;
  const capture = vi.fn(async () => ({
    image: new Blob(["img"]),
    mask: null,
    look: { filter: null, accessories: [], face: null },
  }));
  const send = vi.fn(async () => true);
  const run = createBoothRun({
    sessionId: "ses-1",
    userId: "me",
    countdownSeconds: 3,
    isHost: () => false,
    isEveryoneHere: () => true,
    fetchSession,
    fetchShotUrls: async () => ({}),
    capture,
    send,
    startShot: async () => {},
    onStartShot: (listener) => {
      fireStartShot = listener;
      return () => {
        fireStartShot = null;
      };
    },
    onNews: () => () => {},
    announceShot: () => {},
    onOver: () => {},
  });
  const stop = run.start();
  return {
    stop,
    capture,
    send,
    trigger: (delayMs = 100) =>
      fireStartShot?.({
        sessionId: "ses-1",
        requestId: "req-1",
        round: 1,
        attempt: 1,
        delayMs,
      }),
  };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("round wait measurements", () => {
  test("reports the finished strip once after the last countdown", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetch);
    try {
      const session = makeSession("shared", "me");
      const t = setup(async () => ({ ...session }));
      await vi.advanceTimersByTimeAsync(0);
      t.trigger(100);
      await vi.advanceTimersByTimeAsync(100);
      session.status = "done";
      session.stripId = "strip-1";
      session.shots = [
        { userId: "me", round: 1 },
        { userId: "other", round: 1 },
      ];
      session.paths = ["sessions/ses-1/1-1/me.jpg", "sessions/ses-1/1-1/other.jpg"];
      await vi.advanceTimersByTimeAsync(3_000);
      expect(fetch).toHaveBeenCalledWith(
        "/api/performance",
        expect.objectContaining({
          body: JSON.stringify({ name: "strip_ready_ms", value: 2_900 }),
        }),
      );
      await vi.advanceTimersByTimeAsync(3_000);
      expect(fetch).toHaveBeenCalledTimes(2);
      t.stop();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  test("reports once when all current-attempt shots are observed", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetch);
    try {
      const session = makeSession("shared", "me");
      const t = setup(async () => session);
      await vi.advanceTimersByTimeAsync(0);
      t.trigger(100);
      await vi.advanceTimersByTimeAsync(100);
      session.shots = [
        { userId: "me", round: 1 },
        { userId: "other", round: 1 },
      ];
      session.paths = ["sessions/ses-1/1-1/me.jpg", "sessions/ses-1/1-1/other.jpg"];
      await vi.advanceTimersByTimeAsync(3_000);
      expect(fetch).toHaveBeenCalledWith(
        "/api/performance",
        expect.objectContaining({
          body: JSON.stringify({ name: "round_wait_ms", value: 2_900 }),
        }),
      );
      await vi.advanceTimersByTimeAsync(3_000);
      expect(fetch).toHaveBeenCalledTimes(1);
      t.stop();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("booth-run shoot waits for session (G20)", () => {
  test("waits for pending fetchSession in shared mode so the mask is captured", async () => {
    const pending = deferred<LoadedSession>();
    const t = setup(() => pending.promise);
    t.trigger(100);
    await vi.advanceTimersByTimeAsync(100);
    expect(t.capture).not.toHaveBeenCalled();

    pending.resolve(makeSession("shared", "me"));
    await vi.advanceTimersByTimeAsync(0);
    expect(t.capture).toHaveBeenCalledWith(true);
    t.stop();
  });

  test("waits for pending fetchSession in turns mode and skips when not our turn", async () => {
    const pending = deferred<LoadedSession>();
    const t = setup(() => pending.promise);
    t.trigger(100);
    await vi.advanceTimersByTimeAsync(100);
    expect(t.capture).not.toHaveBeenCalled();

    pending.resolve(makeSession("turns", "other"));
    await vi.advanceTimersByTimeAsync(0);
    expect(t.capture).not.toHaveBeenCalled();
    expect(t.send).not.toHaveBeenCalled();
    t.stop();
  });

  test("does not capture when session fails to load", async () => {
    const t = setup(async () => {
      throw new Error("offline");
    });
    t.trigger(100);
    await vi.advanceTimersByTimeAsync(100);
    expect(t.capture).not.toHaveBeenCalled();
    t.stop();
  });
});

describe("booth-run host retry preserves requestId (G21)", () => {
  test("reuses the failed startNext requestId on retry instead of burning an attempt", async () => {
    const issued: StartShot[] = [];
    let failFirst = true;
    const run = createBoothRun({
      sessionId: "ses-1",
      userId: "me",
      countdownSeconds: 3,
      isHost: () => true,
      isEveryoneHere: () => true,
      fetchSession: async () => makeSession("shared", "me"),
      fetchShotUrls: async () => ({}),
      capture: vi.fn(async () => null),
      send: vi.fn(async () => true),
      startShot: async (payload) => {
        issued.push(payload);
        if (failFirst) {
          failFirst = false;
          throw new Error("publish failed after DB write");
        }
        // Simulates k407_issue_start_shot idempotent branch: only the same requestId succeeds
        // during the active countdown window without retry: true.
        if (!payload.retry && payload.requestId !== issued[0]?.requestId) {
          throw new Error("CONFLICT");
        }
      },
      onStartShot: () => () => {},
      onNews: () => () => {},
      announceShot: () => {},
      onOver: () => {},
    });
    const stop = run.start();
    // Initial refresh + BETWEEN_MS wait triggers startNext(1).
    await vi.advanceTimersByTimeAsync(1500);
    expect(issued).toHaveLength(1);
    expect(run.getSnapshot().stage).toMatchObject({ kind: "stuck", round: 1 });

    const ok = await run.retry();
    expect(ok).toBe(true);
    expect(issued).toHaveLength(2);
    expect(issued[1]?.requestId).toBe(issued[0]?.requestId);
    expect(issued[1]?.retry).toBeUndefined();
    stop();
  });
});

describe("booth-run first round", () => {
  test("waits for someone still opening the booth, but not forever", async () => {
    let isEveryoneHere = false;
    const startShot = vi.fn(async () => {});
    const run = () =>
      createBoothRun({
        sessionId: "ses-1",
        userId: "me",
        countdownSeconds: 3,
        isHost: () => true,
        isEveryoneHere: () => isEveryoneHere,
        fetchSession: async () => makeSession("shared", "me"),
        fetchShotUrls: async () => ({}),
        capture: async () => null,
        send: async () => true,
        startShot,
        onStartShot: () => () => {},
        onNews: () => () => {},
        announceShot: () => {},
        onOver: () => {},
      }).start();

    let stop = run();
    await vi.advanceTimersByTimeAsync(5000);
    expect(startShot).not.toHaveBeenCalled();
    isEveryoneHere = true;
    await vi.advanceTimersByTimeAsync(200);
    expect(startShot).toHaveBeenCalled();
    stop();

    startShot.mockClear();
    isEveryoneHere = false;
    stop = run();
    await vi.advanceTimersByTimeAsync(12_500);
    expect(startShot).toHaveBeenCalled();
    stop();
  });
});
