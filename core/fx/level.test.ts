import { describe, expect, it } from "vitest";
import { FX_ALLOWS, nextFxLevel, startingFxLevel } from "./level";

describe("FX level", () => {
  it("goes round lite, partial, full, lite", () => {
    expect([nextFxLevel("lite"), nextFxLevel("partial"), nextFxLevel("full")]).toEqual([
      "partial",
      "full",
      "lite",
    ]);
  });
  it("starts full, lite for reduced motion, and a stored choice always wins", () => {
    expect(startingFxLevel(null, false)).toBe("full");
    expect(startingFxLevel(null, true)).toBe("lite");
    expect(startingFxLevel("partial", true)).toBe("partial");
    expect(startingFxLevel("loud", false)).toBe("full");
  });
  it("draws no drifting shapes below full and nothing at lite", () => {
    expect(FX_ALLOWS.partial).toMatchObject({ ambient: false, showers: true, maxParticles: 80 });
    expect(FX_ALLOWS.lite).toMatchObject({ ambient: false, showers: false, maxParticles: 0 });
    expect(FX_ALLOWS.full).toMatchObject({ ambient: true, showers: true, maxParticles: 260 });
  });
});
