import { describe, expect, it } from "vitest";
import { createDraft } from "@/modules/strip";
import {
  displayedThemeId,
  PLAIN_FX,
  readManifest,
  themeColors,
  themeFx,
  withTheme,
  type Theme,
  type ThemeManifest,
} from "./theme";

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

const winter = (manifest: Partial<ThemeManifest>): Theme => ({
  id: "w",
  name: "Mùa đông",
  manifest: { colors: { primary: "#1d5bd6", ready: "#000" }, ...manifest } as ThemeManifest,
});

describe("themeColors", () => {
  it("uses the dark colors in dark mode, and the light ones when there are none", () => {
    const both = winter({ colorsDark: { primary: "#60a5fa" } });
    expect(themeColors(both, true)).toEqual({ primary: "#60a5fa" });
    expect(themeColors(both, false)).toEqual({ primary: "#1d5bd6" });
    expect(themeColors(winter({}), true)).toEqual({ primary: "#1d5bd6" });
  });
  it("never repaints the safe and destroy colors", () => {
    const sneaky = winter({
      colors: { "destructive-foreground": "#fff", ready: "#f00", ring: "#00f" },
    });
    expect(themeColors(sneaky, false)).toEqual({ ring: "#00f" });
  });
  it("gives nothing without a theme", () => {
    expect(themeColors(null, false)).toEqual({});
  });
});

describe("readManifest", () => {
  it("keeps the shapes this app can draw", () => {
    const manifest = readManifest({
      version: 2,
      fx: { look: { shapes: ["snow", "unicorn"], colors: ["#fff"] }, ambient: 6, burst: 20 },
    });
    expect(manifest.fx).toEqual({
      look: { shapes: ["snow"], colors: ["#fff"] },
      ambient: 6,
      burst: 20,
    });
  });
  it("drops effects it cannot draw, so the plain ones are used", () => {
    const manifest = readManifest({
      version: 2,
      fx: { look: { shapes: ["unicorn"], colors: [] } },
    });
    expect(themeFx({ id: "x", name: "x", manifest })).toBe(PLAIN_FX);
  });
});

describe("displayedThemeId", () => {
  it("follows committed when preview is undefined", () => {
    expect(displayedThemeId(null, undefined)).toBeNull();
    expect(displayedThemeId("winter", undefined)).toBe("winter");
  });

  it("returns null when explicitly previewing no theme", () => {
    expect(displayedThemeId("winter", null)).toBeNull();
  });

  it("returns the preview id over committed", () => {
    expect(displayedThemeId(null, "winter")).toBe("winter");
    expect(displayedThemeId("summer", "winter")).toBe("winter");
  });
});
