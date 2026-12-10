import { describe, expect, it } from "vitest";
import { faceToFractions, maskStats, maskToRgba } from "./mask";

describe("maskStats", () => {
  it("counts foreground and soft pixels", () => {
    const stats = maskStats(new Float32Array([0, 0, 1, 1, 0.5, 0.95]));
    expect(stats.foregroundRatio).toBeCloseTo(4 / 6);
    expect(stats.softEdgeRatio).toBeCloseTo(1 / 5);
  });
  it("is zero for an empty or all-background mask", () => {
    expect(maskStats(new Float32Array([]))).toEqual({ foregroundRatio: 0, softEdgeRatio: 0 });
    expect(maskStats(new Float32Array([0, 0]))).toEqual({ foregroundRatio: 0, softEdgeRatio: 0 });
  });
});

describe("maskToRgba", () => {
  it("makes opaque gray pixels, clamped to 0..1", () => {
    expect([...maskToRgba(new Float32Array([0, 1, 2]))]).toEqual([
      0, 0, 0, 255, 255, 255, 255, 255, 255, 255, 255, 255,
    ]);
  });
});

describe("faceToFractions", () => {
  it("divides by the image size", () => {
    expect(
      faceToFractions(
        { originX: 50, originY: 20, width: 100, height: 40 },
        { width: 200, height: 100 },
      ),
    ).toEqual({
      x: 0.25,
      y: 0.2,
      width: 0.5,
      height: 0.4,
    });
  });
});
