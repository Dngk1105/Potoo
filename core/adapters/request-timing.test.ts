import { afterEach, describe, expect, it, vi } from "vitest";
import { responseOutcome, startRequestTiming } from "./request-timing";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("request timing", () => {
  it("reports a bounded duration once without request details", async () => {
    vi.spyOn(performance, "now").mockReturnValueOnce(100).mockReturnValueOnce(125);
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetch);
    const finish = startRequestTiming("room_join");
    finish("ok");
    finish("network_error");
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith(
      "/api/performance/request",
      expect.objectContaining({
        keepalive: true,
        body: JSON.stringify({ operation: "room_join", outcome: "ok", clientTotalMs: 25 }),
      }),
    );
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
  });

  it("copies only allowed numeric server timings from the same response", () => {
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetch);
    const response = new Response(null, {
      headers: {
        "Server-Timing": "server;dur=24.50, db;dur=10.25, storage;dur=3.50, secret;desc=private",
      },
    });
    startRequestTiming("room_join")("ok", response);
    const body = JSON.parse(fetch.mock.calls[0][1].body);
    expect(body).toEqual({
      operation: "room_join",
      outcome: "ok",
      clientTotalMs: expect.any(Number),
      serverTotalMs: 24.5,
      databaseRoundtripMs: 10.25,
      storageRoundtripMs: 3.5,
    });
  });

  it("ignores a phase without a total or with duplicate labels", () => {
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetch);
    for (const header of ["db;dur=5", "server;dur=4, server;dur=5, db;dur=2"]) {
      startRequestTiming("room_join")(
        "ok",
        new Response(null, { headers: { "Server-Timing": header } }),
      );
    }
    for (const [, options] of fetch.mock.calls) {
      const body = JSON.parse(options.body);
      expect(body.serverTotalMs).toBeUndefined();
      expect(body.databaseRoundtripMs).toBeUndefined();
    }
  });

  it("releases stalled sends after timeout and admits later measurements", async () => {
    vi.useFakeTimers();
    try {
      const signals: AbortSignal[] = [];
      const fetch = vi.fn((_url: string, options: RequestInit) => {
        signals.push(options.signal as AbortSignal);
        return new Promise<Response>(() => {});
      });
      vi.stubGlobal("fetch", fetch);
      for (let index = 0; index < 11; index += 1) startRequestTiming("room_join")("ok");
      expect(fetch).toHaveBeenCalledTimes(10);
      await vi.advanceTimersByTimeAsync(10_000);
      expect(signals.every((signal) => signal.aborted)).toBe(true);
      startRequestTiming("room_join")("ok");
      expect(fetch).toHaveBeenCalledTimes(11);
      await vi.advanceTimersByTimeAsync(10_000);
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([-1, Infinity, NaN, 3_600_001])("drops invalid duration %s", (duration) => {
    vi.spyOn(performance, "now").mockReturnValueOnce(0).mockReturnValueOnce(duration);
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    startRequestTiming("session_start")("ok");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("does not disrupt the action if telemetry throws or rejects", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    expect(() => startRequestTiming("room_join")("network_error")).not.toThrow();
    await Promise.resolve();
    vi.stubGlobal(
      "fetch",
      vi.fn(() => {
        throw new Error("offline");
      }),
    );
    expect(() => startRequestTiming("room_join")("network_error")).not.toThrow();
  });

  it.each([
    [200, "ok"],
    [302, "http_other"],
    [404, "http_4xx"],
    [503, "http_5xx"],
    [0, "http_other"],
  ] as const)("classifies status %i as %s", (status, outcome) =>
    expect(responseOutcome(status)).toBe(outcome),
  );
});
