import { describe, expect, it } from "vitest";
import { confidenceToAlpha, hasMoved, maskToRgba } from "./mask";

describe("confidenceToAlpha", () => {
  it("is white, see-through up to the low edge and solid from the high one", () => {
    const pixels = confidenceToAlpha(new Float32Array([0, 0.45, 0.625, 0.8, 1]), [0.45, 0.8]);
    const alphas = [0, 1, 2, 3, 4].map((i) => pixels[i * 4 + 3]!);
    expect(alphas[0]).toBe(0);
    expect(alphas[1]).toBeLessThanOrEqual(1);
    expect(alphas[2]).toBeGreaterThan(120);
    expect(alphas[2]).toBeLessThan(135);
    expect(alphas.slice(3)).toEqual([255, 255]);
    expect([...pixels.slice(0, 3)]).toEqual([255, 255, 255]);
  });
});

describe("maskToRgba", () => {
  it("is an opaque gray, kept between black and white", () => {
    expect([...maskToRgba(new Float32Array([-1, 0.5, 2]))]).toEqual([
      0, 0, 0, 255, 128, 128, 128, 255, 255, 255, 255, 255,
    ]);
  });
});

describe("hasMoved", () => {
  const gray = (value: number, tiles = 12) =>
    new Uint8ClampedArray(Array.from({ length: tiles }, () => [value, value, value, 255]).flat());

  it("lets camera noise pass", () => {
    expect(hasMoved(gray(100), gray(105))).toBe(false);
  });
  it("sees one tile change", () => {
    const now = gray(100);
    now.set([160, 160, 160], 4 * 7);
    expect(hasMoved(gray(100), now)).toBe(true);
  });
  it("counts another picture size as moved", () => {
    expect(hasMoved(gray(100), gray(100, 4))).toBe(true);
  });
});
