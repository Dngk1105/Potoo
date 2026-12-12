import { describe, expect, it } from "vitest";
import { canvasFilter, colorMatrix, recolor } from "./filter";
import { placeAccessory, placeShot } from "./shot";
import type { FaceBox } from "./types";

const face = (x: number, y: number, rotation = 0): FaceBox => ({
  x,
  y,
  width: 0.2,
  height: 0.2,
  rotation,
  aspect: 2,
});

describe("placeShot", () => {
  const slot = { x: 10, y: 20, width: 100, height: 100 };
  it("shows the middle without a face", () => {
    expect(placeShot(slot, 2, null)).toEqual({ x: -40, y: 20, width: 200, height: 100 });
  });
  it("brings a face to the middle of the slot", () => {
    const { x, width } = placeShot(slot, 2, face(0.5, 0.4));
    expect(x + 0.6 * width).toBeCloseTo(60);
  });
  it("stops at the edge of the photo", () => {
    expect(placeShot(slot, 2, face(0, 0.4)).x).toBe(10);
    expect(placeShot(slot, 2, face(0.8, 0.4)).x).toBe(-90);
  });
});

describe("placeAccessory", () => {
  const shot = { x: 0, y: 0, width: 200, height: 100 };
  it("follows the face", () => {
    const hat = { x: 0, y: -1, scale: 1.5, rotation: 0 };
    const upright = placeAccessory(shot, face(0.4, 0.4), hat);
    expect(upright).toEqual({ x: 100, y: 30, size: 60, rotation: 0 });
    // Head tilted to the right: the hat moves to the right with it.
    const tilted = placeAccessory(shot, face(0.4, 0.4, 90), hat);
    expect(tilted.x).toBeCloseTo(120);
    expect(tilted.y).toBeCloseTo(50);
    expect(tilted.rotation).toBe(90);
  });
});

describe("filter", () => {
  it("has the same steps for CSS and for pixels", () => {
    expect(canvasFilter({ name: "bw", params: {} })).toBe("grayscale(1) contrast(1.1)");
    const pixels = new Uint8ClampedArray([255, 0, 0, 255]);
    recolor(pixels, colorMatrix({ name: "bw", params: {} }));
    // 255 * 0.2126 = 54.2, then (54.2 - 127.5) * 1.1 + 127.5
    expect([...pixels]).toEqual([47, 47, 47, 255]);
  });
  it("leaves the picture alone when the filter is unknown", () => {
    expect(canvasFilter({ name: "nope", params: {} })).toBe("none");
    const pixels = new Uint8ClampedArray([1, 2, 3, 4]);
    recolor(pixels, colorMatrix({ name: "nope", params: {} }));
    expect([...pixels]).toEqual([1, 2, 3, 4]);
  });
});
