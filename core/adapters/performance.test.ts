import { afterEach, describe, expect, it, vi } from "vitest";
import { reportPerformance } from "./performance";

afterEach(() => vi.unstubAllGlobals());

describe("reportPerformance", () => {
  it("sends only the measurement name and value", () => {
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetch);
    reportPerformance("web_lcp", 123);
    expect(fetch).toHaveBeenCalledWith(
      "/api/performance",
      expect.objectContaining({
        method: "POST",
        keepalive: true,
        body: '{"name":"web_lcp","value":123}',
      }),
    );
  });

  it("does not send invalid values", () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    for (const value of [-1, Number.NaN, Infinity, 1_000_000_000_001]) {
      reportPerformance("web_lcp", value);
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  it("does not throw when sending fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    expect(() => reportPerformance("web_lcp", 123)).not.toThrow();
    await Promise.resolve();
    vi.stubGlobal(
      "fetch",
      vi.fn(() => {
        throw new Error("unavailable");
      }),
    );
    expect(() => reportPerformance("web_lcp", 123)).not.toThrow();
  });
});
