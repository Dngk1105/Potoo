import { describe, expect, it } from "vitest";
import { createDraft } from "@/modules/strip";
import { withTheme, type ThemeManifest } from "./theme";

const frame = {
  version: 1 as const,
  width: 600,
  height: 1000,
  overlay: "",
  slots: [0, 1, 2].map((i) => ({ x: 0, y: i * 300, width: 600, height: 280, radius: 0 })),
};
const day = { background: "/day.svg", foreground: null };
const night = { background: "/night.svg", foreground: "/snow.svg" };
const theme = {
  scenes: [day, night],
  text: { value: "Hè", font: "serif", color: "red" },
} as ThemeManifest;

describe("withTheme", () => {
  it("writes the theme's words below the slots", () => {
    const { decor, slots } = withTheme(createDraft(frame, ["a"]), theme);
    expect(decor).toMatchObject([{ kind: "text", value: "Hè", x: 300, y: 940 }]);
    expect(slots.every(({ scene }) => scene === null)).toBe(true);
  });
  it("gives the slots of a shared strip a scene in turn", () => {
    const { slots } = withTheme(createDraft(frame, ["a", "b"], "shared"), theme);
    expect(slots.map(({ scene }) => scene)).toEqual([day, night, day]);
  });
});
