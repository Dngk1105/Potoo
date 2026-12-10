import { describe, expect, test } from "vitest";
import { isReady, moveTo, UNKNOWN_PRESENCE, wantsAgain, withAgain, withReady } from "./presence";

describe("presence", () => {
  const ready = withReady(UNKNOWN_PRESENCE, true, 3);

  test("READY counts only for the booth version it was given to", () => {
    expect(isReady(ready, 3)).toBe(true);
    expect(isReady(ready, 4)).toBe(false);
    expect(isReady(withReady(ready, false, 3), 3)).toBe(false);
    expect(isReady(undefined, 0)).toBe(false);
    expect(isReady(UNKNOWN_PRESENCE, 0)).toBe(false);
  });

  test.each(["gallery", "studio", "booth"] as const)("going to the %s drops READY", (place) => {
    const away = moveTo(ready, place);
    expect(isReady(away, 3)).toBe(false);
    expect(isReady(moveTo(away, "lobby"), 3)).toBe(false);
    expect(withReady(away, true, 3).readyVersion).toBeNull();
  });

  test("staying put keeps READY", () => {
    expect(moveTo(ready, "lobby")).toBe(ready);
  });

  test("wanting another session counts in the booth only, and never as READY", () => {
    const inBooth = moveTo(ready, "booth");
    const again = withAgain(inBooth, true, 3);
    expect(wantsAgain(again, 3)).toBe(true);
    expect(isReady(again, 3)).toBe(false);
    expect(wantsAgain(again, 4)).toBe(false);
    expect(wantsAgain(withAgain(again, false, 3), 3)).toBe(false);
    expect(wantsAgain(moveTo(again, "lobby"), 3)).toBe(false);
    expect(wantsAgain(withAgain(UNKNOWN_PRESENCE, true, 3), 3)).toBe(false);
    expect(wantsAgain(undefined, 0)).toBe(false);
  });
});
