import { describe, expect, it } from "vitest";
import {
  applyBoothThemeToDocument,
  BOOTH_THEME_ASSET_ID,
  BOOTH_THEME_STORAGE_KEY,
  isBoothThemeKey,
  readStoredBoothTheme,
} from "./booth-theme";

describe("booth-theme", () => {
  it("validates booth theme keys", () => {
    expect(isBoothThemeKey("none")).toBe(true);
    expect(isBoothThemeKey("winter")).toBe(true);
    expect(isBoothThemeKey("birthday")).toBe(true);
    expect(isBoothThemeKey("summer")).toBe(true);
    expect(isBoothThemeKey("tet")).toBe(true);
    expect(isBoothThemeKey("unknown")).toBe(false);
    expect(isBoothThemeKey(null)).toBe(false);
  });

  it("reads stored booth theme safely and defaults to none", () => {
    expect(readStoredBoothTheme({ getItem: () => "tet" })).toBe("tet");
    expect(readStoredBoothTheme({ getItem: () => "invalid" })).toBe("none");
    expect(readStoredBoothTheme({ getItem: () => null })).toBe("none");
    expect(
      readStoredBoothTheme({
        getItem: () => {
          throw new Error("blocked");
        },
      }),
    ).toBe("none");
  });

  it("applies data-booth-theme on root element", () => {
    const root = { dataset: {} as DOMStringMap } as HTMLElement;
    applyBoothThemeToDocument("winter", root);
    expect(root.dataset.boothTheme).toBe("winter");
  });

  it("maps theme keys to seeded database theme asset ids", () => {
    expect(BOOTH_THEME_ASSET_ID.winter).toBe("74e30000-0000-4000-8000-000000000001");
    expect(BOOTH_THEME_ASSET_ID.birthday).toBe("74e30000-0000-4000-8000-000000000002");
    expect(BOOTH_THEME_ASSET_ID.summer).toBe("74e30000-0000-4000-8000-000000000003");
    expect(BOOTH_THEME_ASSET_ID.tet).toBe("74e30000-0000-4000-8000-000000000004");
    expect(BOOTH_THEME_STORAGE_KEY).toBe("potoo-booth-theme");
  });
});
