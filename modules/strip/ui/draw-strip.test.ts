import { describe, expect, it, vi } from "vitest";
import { canvasFilter } from "../logic/filter";
import type { DrawCommand } from "../logic/render";
import { paint, type Pictures } from "./draw-strip";

describe("canvasFilter", () => {
  it("maps presets and numeric params, else none", () => {
    expect(canvasFilter(null)).toBe("none");
    expect(canvasFilter({ name: "bw", params: {} })).toContain("grayscale");
    expect(canvasFilter({ name: "x", params: { brightness: 1.2 } })).toBe("brightness(1.2)");
    expect(canvasFilter({ name: "unknown", params: {} })).toBe("none");
  });
});

describe("paint shot clipping (G23)", () => {
  it("clips only to the slot so hats/accessories above the layer box are not cut off", () => {
    vi.stubGlobal("CanvasRenderingContext2D", { prototype: { filter: "none" } });
    try {
      const rectCalls: number[][] = [];
      const clip = vi.fn();
      const drawImage = vi.fn();
      const ctx = {
        save: vi.fn(),
        restore: vi.fn(),
        beginPath: vi.fn(),
        rect: vi.fn((...args: number[]) => rectCalls.push(args)),
        clip,
        translate: vi.fn(),
        scale: vi.fn(),
        rotate: vi.fn(),
        drawImage,
        filter: "none",
      } as unknown as CanvasRenderingContext2D;

      const command: DrawCommand = {
        kind: "image",
        clip: { x: 0, y: 0, width: 600, height: 600, radius: 0 },
        src: { userId: "a", round: 1 },
        x: 100,
        y: 200,
        width: 200,
        height: 200,
        mirrored: false,
        cutOut: true,
        filter: null,
        face: { x: 0.5, y: 0.3, width: 0.3, height: 0.3, rotation: 0, aspect: 1 },
        accessories: [
          { id: "hat", asset: "/effects/hat.svg", x: 0, y: -0.9, scale: 1, rotation: 0 },
        ],
      };
      const fakePic = { width: 400, height: 400 } as unknown as HTMLImageElement;
      const pictures: Pictures = {
        shot: () => fakePic,
        asset: () => fakePic,
      };

      paint(ctx, [command], pictures);
      // Clipped once to the slot (0,0,600,600), not a second time to the layer box (100,200,200,200).
      expect(clip).toHaveBeenCalledTimes(1);
      expect(rectCalls).toEqual([[0, 0, 600, 600]]);
      expect(drawImage).toHaveBeenCalledTimes(2);

      // Without a face the screen shows the middle of the shot, cut to the layer box; so does the PNG.
      rectCalls.length = 0;
      paint(ctx, [{ ...command, face: null, accessories: [] }], pictures);
      expect(rectCalls).toEqual([
        [0, 0, 600, 600],
        [100, 200, 200, 200],
      ]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
