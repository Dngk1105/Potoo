import { describe, expect, it } from "vitest";
import { FROZEN_AFTER_MS, isFrozen, letterboxFace, nextPulse, processedLayout } from "./processed";

describe("processedLayout", () => {
  it("splits a 640x720 video into picture on top and mask below", () => {
    expect(processedLayout(640, 720)).toEqual({
      picture: { x: 0, y: 0, width: 640, height: 360 },
      mask: { x: 0, y: 360, width: 640, height: 360 },
    });
  });

  it("scales with the video and rejects other shapes", () => {
    expect(processedLayout(320, 360)?.mask).toEqual({ x: 0, y: 180, width: 320, height: 180 });
    expect(processedLayout(1280, 720)).toBeNull();
    expect(processedLayout(0, 0)).toBeNull();
  });
});

describe("frozen video", () => {
  it("is fresh while time moves and frozen once it stands still too long", () => {
    let pulse = nextPulse(undefined, 1, 0);
    pulse = nextPulse(pulse, 1, FROZEN_AFTER_MS);
    expect(isFrozen(pulse, FROZEN_AFTER_MS)).toBe(false);
    expect(isFrozen(pulse, FROZEN_AFTER_MS + 1)).toBe(true);
    pulse = nextPulse(pulse, 2, FROZEN_AFTER_MS + 2);
    expect(isFrozen(pulse, FROZEN_AFTER_MS + 2)).toBe(false);
  });
});

describe("letterboxFace (G18)", () => {
  it("maps a portrait 9:16 face anchor into the pillarboxed 16:9 worker frame", () => {
    const portrait = { x: 0.35, y: 0.25, width: 0.3, height: 0.2, rotation: 5, aspect: 9 / 16 };
    const mapped = letterboxFace(portrait);
    expect(mapped.aspect).toBeCloseTo(16 / 9);
    expect(mapped.y).toBeCloseTo(0.25);
    expect(mapped.height).toBeCloseTo(0.2);
    expect(mapped.x + mapped.width / 2).toBeCloseTo(0.5);
    expect(mapped.width).toBeCloseTo(0.3 * (9 / 16 / (16 / 9)));
    expect(mapped.rotation).toBe(5);
  });

  it("keeps a 16:9 face anchor unchanged", () => {
    const wide = { x: 0.3, y: 0.2, width: 0.2, height: 0.3, rotation: 0, aspect: 16 / 9 };
    expect(letterboxFace(wide)).toEqual(wide);
  });
});
