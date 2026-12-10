import { describe, expect, it } from "vitest";
import { FROZEN_AFTER_MS, isFrozen, nextPulse, processedLayout } from "./processed";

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
