import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ hook: vi.fn(), report: vi.fn() }));
vi.mock("next/web-vitals", () => ({ useReportWebVitals: mocks.hook }));
vi.mock("@/core/adapters", () => ({ reportPerformance: mocks.report }));
import { PerformanceVitals } from "./performance-vitals";

describe("PerformanceVitals", () => {
  it("sends only the three selected Web Vitals", () => {
    expect(PerformanceVitals()).toBeNull();
    const callback = mocks.hook.mock.calls[0]?.[0];
    callback({ name: "LCP", value: 120 });
    callback({ name: "INP", value: 60 });
    callback({ name: "CLS", value: 0.1 });
    callback({ name: "FCP", value: 12 });
    expect(mocks.report.mock.calls).toEqual([
      ["web_lcp", 120],
      ["web_inp", 60],
      ["web_cls", 0.1],
    ]);
  });
});
