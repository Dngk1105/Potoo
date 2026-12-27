import { expect, test } from "vitest";
import { DEFAULT_SETTINGS, parseSettings } from "./settings";

test("keeps valid settings", () => {
  const settings = { approveJoins: true, maxSessions: 2, countdownSeconds: 10 } as const;
  expect(parseSettings(settings)).toEqual(settings);
});

test.each([
  null,
  {},
  "x",
  { approveJoins: "yes", maxSessions: -1, countdownSeconds: 4 },
  { maxSessions: 1.5, framePresetId: "slots-4" },
])("falls back to the defaults for %j", (value) => {
  expect(parseSettings(value)).toEqual(DEFAULT_SETTINGS);
});

test("a room that saved approveJoins false keeps it", () => {
  expect(parseSettings({ approveJoins: false }).approveJoins).toBe(false);
  expect(DEFAULT_SETTINGS.approveJoins).toBe(true);
});
