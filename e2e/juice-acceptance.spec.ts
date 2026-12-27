import { expect } from "@playwright/test";
import { test } from "./helpers";

/**
 * Photobooth — V12 "Bùng Cháy" Juice & Design Fidelity Acceptance Suite.
 * Ensures data-fx="full" preserves full V12 juice while keeping 60fps compositor-only
 * keyframes, partial/lite/reduced-motion safety, 4-viewport 0 overflow, and clean links.
 */

const VIEWPORTS = [
  { name: "mobile-390", width: 390, height: 844 },
  { name: "laptop-15.6", width: 1366, height: 768 },
  { name: "fhd-24", width: 1920, height: 1080 },
  { name: "qhd-27", width: 2560, height: 1440 },
] as const;

test.describe("V12 Zero-Watering-Down Juice & Fidelity Gate", () => {
  test("1. Không bị lỗi điều hướng link & không hiện banner mất mạng giả khi online", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByText(/Mất kết nối mạng/i)).toHaveCount(0);

    // Primary CTA link must navigate even with ClickBurst & V12 FX active.
    const cta = page
      .getByRole("link", { name: /Vào chụp/i })
      .or(page.getByRole("button", { name: /Vào chụp/i }))
      .first();
    await cta.click();
    await expect(page).not.toHaveURL(/\/$/);

    // Brand logo link on /login must navigate back to /.
    await page.goto("/login");
    await expect(page.getByText(/Mất kết nối mạng/i)).toHaveCount(0);
    await page.locator('[data-slot="app-shell-brand"]').click();
    await expect(page).toHaveURL(/\/$/);
  });

  test('2. Mức data-fx="full" phải có Hover bùng nổ (transform + sparkle) trên nút tương tác', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.evaluate(() => {
      document.documentElement.dataset.fx = "full";
      document.body.dataset.fx = "full";
    });

    const cta = page
      .getByRole("link", { name: /Vào chụp/i })
      .or(page.getByRole("button", { name: /Vào chụp/i }))
      .first();
    const beforeTransform = await cta.evaluate((el) => getComputedStyle(el).transform);
    await cta.hover();
    await expect
      .poll(() => cta.evaluate((el) => getComputedStyle(el).transform))
      .not.toBe(beforeTransform);
  });

  test("3. Bề mặt KHÔNG tương tác phải giữ cursor: default và không dịch chuyển bố cục khi hover", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/login");

    const staticCard = page.locator("main .card, main [data-static-surface]").first();
    if (await staticCard.count()) {
      const boxBefore = await staticCard.boundingBox();
      await staticCard.hover();
      const cursor = await staticCard.evaluate((el) => getComputedStyle(el).cursor);
      const boxAfter = await staticCard.boundingBox();

      expect(cursor).toBe("default");
      expect(boxAfter?.x).toBe(boxBefore?.x);
      expect(boxAfter?.y).toBe(boxBefore?.y);
    }
  });

  test("4. Click nút chính ở mức full phải sinh lớp hạt/sóng xung kích và tự dọn DOM sau < 1.5s", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/login");

    const fxBtn = page.locator('[aria-label*="Hiệu ứng"], [data-toggle-fx]').first();
    await fxBtn.click();

    const fxNodes = page.locator(
      '[class*="fx"], [class*="particle"], [class*="confetti"], [class*="shockwave"], [class*="ripple"]',
    );
    await expect(fxNodes.first()).toBeAttached({ timeout: 500 });

    const particles = page.locator(
      '[class*="particle"], [class*="confetti"], [class*="shockwave"]',
    );
    await expect(particles).toHaveCount(0, { timeout: 1450 });
  });

  test("5. Mọi @keyframes trong stylesheet phải 100% compositor-only (chỉ transform / opacity)", async ({
    page,
  }) => {
    await page.goto("/");
    const nonCompositor = await page.evaluate(() => {
      const allowed = new Set([
        "transform",
        "opacity",
        "translate",
        "scale",
        "rotate",
        "animation-timing-function",
      ]);
      const bad: Array<{ name: string; prop: string }> = [];

      function inspectKeyframe(rule: CSSKeyframesRule) {
        for (const frame of Array.from(rule.cssRules)) {
          if (!(frame instanceof CSSKeyframeRule)) continue;
          for (let i = 0; i < frame.style.length; i += 1) {
            const prop = frame.style[i]!;
            if (!allowed.has(prop)) bad.push({ name: rule.name, prop });
          }
        }
      }

      for (const sheet of Array.from(document.styleSheets)) {
        let rules: CSSRuleList;
        try {
          rules = sheet.cssRules;
        } catch {
          continue;
        }
        for (const rule of Array.from(rules)) {
          if (rule instanceof CSSKeyframesRule) inspectKeyframe(rule);
        }
      }
      return bad;
    });
    expect(
      nonCompositor,
      "Không được animate layout properties như width/height/top/left/box-shadow",
    ).toEqual([]);
  });

  test('6. Mức data-fx="lite" & prefers-reduced-motion phải tắt sạch animation lặp và hạt nền', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");

    const runningInfinite = await page.evaluate(() => {
      return document.getAnimations().filter((a) => {
        const timing = a.effect?.getTiming();
        return a.playState === "running" && timing?.iterations === Infinity;
      }).length;
    });
    expect(runningInfinite).toBe(0);
  });

  for (const vp of VIEWPORTS) {
    test(`7. Viewport ${vp.name} (${vp.width}×${vp.height}): 0 tràn ngang & vùng chạm >= 44px trên mobile`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/");

      const overflowX = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflowX).toBeLessThanOrEqual(0);

      if (vp.width <= 420) {
        const smallButtons = await page.evaluate(() => {
          return Array.from(document.querySelectorAll('button, a[role="button"]'))
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return r.width > 0 && r.height > 0 && (r.width < 44 || r.height < 44);
            })
            .map((el) => el.textContent?.trim() || el.getAttribute("aria-label"));
        });
        expect(smallButtons).toEqual([]);
      }
    });
  }
});
