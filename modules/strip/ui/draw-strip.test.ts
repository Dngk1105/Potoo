import { describe, expect, it } from "vitest";
import { canvasFilter } from "./draw-strip";

describe("canvasFilter", () => {
  it("maps presets and numeric params, else none", () => {
    expect(canvasFilter(null)).toBe("none");
    expect(canvasFilter({ name: "bw", params: {} })).toContain("grayscale");
    expect(canvasFilter({ name: "x", params: { brightness: 1.2, blur: 2 } })).toBe(
      "brightness(1.2) blur(2px)",
    );
    expect(canvasFilter({ name: "unknown", params: {} })).toBe("none");
  });
});
