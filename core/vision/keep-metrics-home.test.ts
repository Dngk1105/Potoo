import { describe, expect, test, vi } from "vitest";
import { keepMetricsHome } from "./keep-metrics-home";

const METRICS = "https://odml.pa.googleapis.com/v1/log";

function scopeWithFetch() {
  const sent = vi.fn<typeof fetch>(async () => new Response("real"));
  return { sent, scope: { fetch: sent as typeof fetch } };
}

describe("keepMetricsHome", () => {
  test("answers MediaPipe's usage report without sending it", async () => {
    const { sent, scope } = scopeWithFetch();
    keepMetricsHome(scope);
    expect((await scope.fetch(METRICS, { method: "POST" })).ok).toBe(true);
    expect((await scope.fetch(new Request(METRICS))).ok).toBe(true);
    expect((await scope.fetch(new URL(METRICS))).ok).toBe(true);
    expect(sent).not.toHaveBeenCalled();
  });

  test("passes every other request on, relative ones too", async () => {
    const { sent, scope } = scopeWithFetch();
    keepMetricsHome(scope);
    const init = { method: "POST" };
    expect(await (await scope.fetch("/api/rooms", init)).text()).toBe("real");
    await scope.fetch("https://storage.googleapis.com/model.tflite");
    expect(sent).toHaveBeenNthCalledWith(1, "/api/rooms", init);
    expect(sent).toHaveBeenCalledTimes(2);
  });

  test("wraps fetch once, however many models are loaded", () => {
    const { scope } = scopeWithFetch();
    keepMetricsHome(scope);
    const first = scope.fetch;
    keepMetricsHome(scope);
    expect(scope.fetch).toBe(first);
  });
});
