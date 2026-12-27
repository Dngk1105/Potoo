import { beforeEach, describe, expect, it, vi } from "vitest";
import { createEffectSampler } from "./effect-sampling";

const report = vi.hoisted(() => vi.fn());
vi.mock("@/core/adapters", () => ({ reportPerformance: report }));

beforeEach(() => report.mockReset());

describe("face detection sampling", () => {
  it("samples at most once every ten seconds", () => {
    const sample = createEffectSampler(100);
    sample(10_099, 40);
    expect(report).not.toHaveBeenCalled();
    sample(10_100, 41);
    sample(20_099, 42);
    sample(20_100, 43);
    expect(report.mock.calls).toEqual([
      ["face_detect_ms", 41],
      ["face_detect_ms", 43],
    ]);
  });
});
