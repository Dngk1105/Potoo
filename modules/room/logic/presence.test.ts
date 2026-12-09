import { describe, expect, test } from "vitest";
import { isReady, moveTo, UNKNOWN_PRESENCE, withReady } from "./presence";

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
});
