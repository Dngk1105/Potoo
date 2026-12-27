import { expect, test } from "vitest";
import type { Frame } from "@/modules/theme";
import { defaultFrame, framesFor, suggestFrame } from "./frames";

const frame = (id: string, slots: number, canChoose = true) =>
  ({
    id,
    name: id,
    canChoose,
    isPublic: true,
    overlayUrl: null,
    manifest: { slots: Array.from({ length: slots }) },
  }) as unknown as Frame;

const theme = { manifest: { frames: ["snow4"] } } as never;
const winter = { manifest: { frames: ["snow4"] } } as never;

test("framesFor keeps the theme's frames and plain ones, not other themes' or unchoosable", () => {
  const all = [frame("a2", 2), frame("snow4", 4), frame("hidden", 4, false)];
  expect(framesFor(all, theme, [winter]).map(({ id }) => id)).toEqual(["snow4", "a2"]);
  expect(framesFor(all, null, [winter]).map(({ id }) => id)).toEqual(["a2"]);
});

test("suggestFrame picks the closest frame that fits, more slots on a tie", () => {
  const choices = [frame("a2", 2), frame("a4", 4), frame("a6", 6), frame("a8", 8)];
  expect(suggestFrame(choices, choices[2]!, 4, "per-person")?.id).toBe("a8");
  expect(suggestFrame(choices, choices[2]!, 5, "per-person")).toBeNull();
});

test("defaultFrame fits the people in the room and is nobody's upload", () => {
  const choices = [frame("a2", 2), frame("a3", 3), frame("a4", 4)];
  expect(defaultFrame(choices, 1, "per-person")?.id).toBe("a4");
  expect(defaultFrame(choices, 3, "per-person")?.id).toBe("a3");
  expect(defaultFrame([{ ...choices[2]!, isPublic: false }], 1, "per-person")).toBeNull();
});
