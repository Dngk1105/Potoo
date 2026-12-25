import { describe, expect, it } from "vitest";
import { isSamePicture, NOTHING_SEEN, seeNow } from "./picture-count";

describe("isSamePicture", () => {
  it("draws the first picture and every new one, and skips what was drawn", () => {
    expect(isSamePicture(NOTHING_SEEN, 1, 0)).toBe(false);
    const seen = seeNow(NOTHING_SEEN, 1, 0);
    expect(isSamePicture(seen, 1, 50)).toBe(true);
    expect(isSamePicture(seen, 2, 50)).toBe(false);
  });
  it("never skips where the browser does not count", () => {
    expect(isSamePicture(seeNow(NOTHING_SEEN, 0, 0), 0, 50)).toBe(false);
  });
  it("stops believing a count that stands still, until it moves again", () => {
    const first = seeNow(NOTHING_SEEN, 7, 0);
    expect(isSamePicture(first, 7, 600)).toBe(false);
    const stuck = seeNow(first, 7, 600);
    expect(isSamePicture(stuck, 7, 650)).toBe(false);
    const moving = seeNow(stuck, 8, 700);
    expect(isSamePicture(moving, 8, 750)).toBe(true);
  });
});
