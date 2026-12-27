import { expect, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { createRoom, enterFromPrejoin, expectInLobby, signInAs, test } from "./helpers";
import { expectAccessible } from "./page-health";
import { t } from "./vi";

const PROOF_DIR =
  process.env.HOME_V13_PROOF_DIR ??
  "C:/Users/PC/.gemini/antigravity/brain/fdfb4277-5570-4664-b9a5-ab96d06cb2f7/round-04-home-v13";

const BOOTH_THEMES = ["none", "winter", "birthday", "summer", "tet"] as const;
type BoothTheme = (typeof BOOTH_THEMES)[number];

async function setColorMode(page: Page, target: "light" | "dark") {
  const current = await page.evaluate(() => document.documentElement.dataset.mode ?? "light");
  if (current === target) return;
  await page.locator('[data-slot="theme-toggle"]').filter({ visible: true }).first().click();
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.mode)).toBe(target);
}

async function pickHomeTheme(page: Page, theme: BoothTheme) {
  await page.locator(`[data-slot="home-theme-pill"][data-theme="${theme}"]`).click();
  await expect(page.locator("html")).toHaveAttribute("data-booth-theme", theme);
}

async function settleTransientFx(page: Page) {
  await expect(
    page.locator(".pb-home-wave-ring, .pb-home-iris-ring, .pb-home-burst-p, .pb-fx-particle"),
  ).toHaveCount(0);
}

function collectNonCompositorKeyframes() {
  const allowed = new Set([
    "transform",
    "opacity",
    "translate",
    "scale",
    "rotate",
    "animation-timing-function",
  ]);
  const bad: Array<{ name: string; prop: string }> = [];

  const checkFrames = (kf: CSSKeyframesRule) => {
    for (const frame of Array.from(kf.cssRules)) {
      if (!(frame instanceof CSSKeyframeRule)) continue;
      for (let i = 0; i < frame.style.length; i += 1) {
        const prop = frame.style[i]!;
        if (!allowed.has(prop)) bad.push({ name: kf.name, prop });
      }
    }
  };

  const inspectRule = (rule: CSSRule) => {
    if (rule instanceof CSSKeyframesRule) {
      checkFrames(rule);
      return;
    }
    if ("cssRules" in rule) {
      for (const child of Array.from((rule as CSSGroupingRule).cssRules)) inspectRule(child);
    }
  };

  for (const sheet of Array.from(document.styleSheets)) {
    try {
      for (const rule of Array.from(sheet.cssRules)) inspectRule(rule);
    } catch {
      // Cross-origin stylesheet cannot be inspected.
    }
  }
  return bad;
}

test.describe("Home Landing V13 Acceptance & Proof", () => {
  test("1. Passes Axe WCAG 2.1 AA across all 10 (Light/Dark x 5 Themes) combinations + Kill List", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    await expect(page.locator('[data-slot="home-stage-ready-pill"]')).toContainText(
      t("shell.home.art.readyPill"),
    );
    await expect(page.getByText(/Tách thử/i)).toHaveCount(0);

    for (const mode of ["light", "dark"] as const) {
      await setColorMode(page, mode);
      for (const theme of BOOTH_THEMES) {
        await pickHomeTheme(page, theme);
        await settleTransientFx(page);
        await expectAccessible(page);
      }
    }
  });

  test("2. Compositor-only @keyframes, zero Hero sky overlap, global-pointer parallax, camera snap, and lite FX", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    // 100% @keyframes must only animate compositor properties.
    const badKeyframes = await page.evaluate(collectNonCompositorKeyframes);
    expect(badKeyframes).toEqual([]);

    // Sky items must never intersect Hero H1 or description.
    const skyOverlaps = await page.evaluate(() => {
      const h1 = document.querySelector("h1")?.getBoundingClientRect();
      const sub = document.querySelector('[data-slot="home-hero"] p')?.getBoundingClientRect();
      const skyItems = Array.from(
        document.querySelectorAll('[data-slot="home-sky"] .pb-home-sky-item'),
      );
      const hits: number[] = [];
      const intersects = (a: DOMRect, b: DOMRect) =>
        a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

      skyItems.forEach((el, idx) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return;
        if ((h1 && intersects(r, h1)) || (sub && intersects(r, sub))) hits.push(idx);
      });
      return hits;
    });
    expect(skyOverlaps).toEqual([]);

    // Camera lens tracks mouse even when cursor moves outside the stage card.
    const lens = page.locator('[data-slot="home-camera-lens"]');
    await page.mouse.move(40, 120);
    await expect
      .poll(() => lens.evaluate((el) => (el as SVGGElement).style.transform))
      .toContain("translate3d(");
    const leftTransform = await lens.evaluate((el) => (el as SVGGElement).style.transform);

    await page.mouse.move(1400, 820);
    await expect
      .poll(() => lens.evaluate((el) => (el as SVGGElement).style.transform))
      .not.toBe(leftTransform);

    // Clicking camera switches polaroid sticker without showing a click counter.
    const polaroid = page.locator('[data-slot="home-polaroid"]');
    const beforeSticker = await polaroid.getAttribute("data-sticker");
    await page.locator('[data-slot="home-camera-trigger"]').click();
    await expect(polaroid).not.toHaveAttribute("data-sticker", beforeSticker ?? "");
    await expect(page.getByText(/Tách thử/i)).toHaveCount(0);

    // Lite FX stops running home animations and hides sky.
    const fxBtn = page.locator('[data-slot="fx-toggle"]').filter({ visible: true }).first();
    while ((await page.evaluate(() => document.documentElement.dataset.fx)) !== "lite") {
      await fxBtn.click();
    }
    await expect(page.locator('[data-slot="home-sky"]')).toBeHidden();
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            document
              .getAnimations()
              .filter(
                (anim) =>
                  anim.playState === "running" &&
                  anim.effect instanceof KeyframeEffect &&
                  Boolean(anim.effect.target?.closest('[data-slot="home-page"]')),
              ).length,
        ),
      )
      .toBe(0);
  });

  test("3. Syncs booth theme chosen on Home into Lobby when creating a room", async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const page = await signInAs(browser, "an", "/");
    await pickHomeTheme(page, "winter");
    await settleTransientFx(page);

    const stored = await page.evaluate(() => window.localStorage.getItem("potoo-booth-theme"));
    expect(stored).toBe("winter");

    await page.locator('[data-slot="home-enter-room-cta"]').click();
    await page.waitForURL((url) => url.pathname === "/room");
    await createRoom(page, { name: "Home V13 Sync" });
    await enterFromPrejoin(page);
    await expectInLobby(page);

    await expect(page.locator('[data-slot="theme"]').filter({ visible: true })).toHaveAttribute(
      "data-theme",
      t("shell.home.themes.winter"),
    );
  });

  test("4. Captures the 5 required proof screenshots cleanly", async ({ page }) => {
    test.setTimeout(90_000);
    mkdirSync(PROOF_DIR, { recursive: true });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    // 1. home-light-none
    await setColorMode(page, "light");
    await pickHomeTheme(page, "none");
    await settleTransientFx(page);
    await page.screenshot({ path: path.join(PROOF_DIR, "home-light-none.png"), fullPage: true });

    // 2. home-light-tet
    await pickHomeTheme(page, "tet");
    await settleTransientFx(page);
    await page.screenshot({ path: path.join(PROOF_DIR, "home-light-tet.png"), fullPage: true });

    // 3. home-dark-winter
    await setColorMode(page, "dark");
    await pickHomeTheme(page, "winter");
    await settleTransientFx(page);
    await page.screenshot({ path: path.join(PROOF_DIR, "home-dark-winter.png"), fullPage: true });

    // 4. home-dark-birthday
    await pickHomeTheme(page, "birthday");
    await settleTransientFx(page);
    await page.screenshot({
      path: path.join(PROOF_DIR, "home-dark-birthday.png"),
      fullPage: true,
    });

    // 5. home-mobile-390
    await page.setViewportSize({ width: 390, height: 844 });
    await setColorMode(page, "light");
    await pickHomeTheme(page, "none");
    await settleTransientFx(page);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
    const stepTops = await page
      .locator('[data-slot="home-steps-summary"] > li')
      .evaluateAll((items) => items.map((el) => Math.round(el.getBoundingClientRect().top)));
    expect(stepTops[0]).toBeLessThan(stepTops[1]!);
    expect(stepTops[1]).toBeLessThan(stepTops[2]!);
    await page.screenshot({ path: path.join(PROOF_DIR, "home-mobile-390.png"), fullPage: true });
  });
});
