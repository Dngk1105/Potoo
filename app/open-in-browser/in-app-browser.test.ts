import { describe, expect, it } from "vitest";
import { chromeLink, isInAppBrowser, mobileOs, safeNextPath } from "./in-app-browser";

const ZALO =
  "Mozilla/5.0 (Linux; Android 13; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36 Zalo/22.11";
const FB_IOS =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 [FBAN/FBIOS;FBAV/430.0]";
const CHROME =
  "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36";

describe("in-app browser detection", () => {
  it("spots Zalo, Messenger and Facebook, not plain Chrome", () => {
    expect(isInAppBrowser(ZALO)).toBe(true);
    expect(isInAppBrowser(FB_IOS)).toBe(true);
    expect(isInAppBrowser(CHROME)).toBe(false);
    expect(isInAppBrowser(null)).toBe(false);
  });
  it("tells the phone system", () => {
    expect(mobileOs(ZALO)).toBe("android");
    expect(mobileOs(FB_IOS)).toBe("ios");
    expect(mobileOs("Windows NT 10")).toBe("other");
  });
  it("keeps the next path on this site", () => {
    expect(safeNextPath("/room/abc?x=1")).toBe("/room/abc?x=1");
    expect(safeNextPath("//evil.test")).toBe("/");
    expect(safeNextPath("https://evil.test")).toBe("/");
    expect(safeNextPath(null)).toBe("/");
  });
  it("builds a Chrome link per system", () => {
    const url = new URL("https://photobooth.test/room/abc?x=1");
    expect(chromeLink("android", url)).toBe(
      "intent://photobooth.test/room/abc?x=1#Intent;scheme=https;package=com.android.chrome;end",
    );
    expect(chromeLink("ios", url)).toBe("googlechromes://photobooth.test/room/abc?x=1");
    expect(chromeLink("other", url)).toBeNull();
  });
});
