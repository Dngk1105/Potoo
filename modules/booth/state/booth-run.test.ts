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
