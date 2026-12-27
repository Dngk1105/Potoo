import { afterEach, expect, it, vi } from "vitest";
import { elapsedPerformanceTime, performanceTime } from "./clock";

afterEach(() => vi.restoreAllMocks());

it("drops unavailable, invalid or backwards clock readings", () => {
  const clock = vi.spyOn(performance, "now");
  clock.mockImplementationOnce(() => {
    throw new Error("unavailable");
  });
  clock.mockReturnValueOnce(NaN).mockReturnValueOnce(-1).mockReturnValueOnce(9);
  expect(performanceTime()).toBeNull();
  expect(performanceTime()).toBeNull();
  expect(performanceTime()).toBeNull();
  expect(elapsedPerformanceTime(10)).toBeNull();
  expect(elapsedPerformanceTime(null)).toBeNull();
});

it("returns elapsed duration when the clock is valid", () => {
  vi.spyOn(performance, "now").mockReturnValueOnce(18);
  expect(elapsedPerformanceTime(10)).toBe(8);
});
