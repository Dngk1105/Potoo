import { devices, expect, type Page } from "@playwright/test";
import { expectInLobby, gather, startSession, test } from "./helpers";

// Not the real thing: a phone-sized window of the desktop browser.
const { viewport, deviceScaleFactor, isMobile, hasTouch } = devices["Pixel 7"];
const PHONE = { viewport, deviceScaleFactor, isMobile, hasTouch };

/** Nothing sticks out sideways. Keeps a picture in test-results/phone to look at. */
async function look(page: Page, name: string) {
  await page.screenshot({ path: `test-results/phone/${name}.png`, fullPage: true });
  const tooWide = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(tooWide, name).toBe(0);
}

test("the screens of a session fit a phone", async ({ browser }) => {
  test.setTimeout(180_000);
  const { host, everyone, roomId } = await gather(
    browser,
    ["an", "binh", "chi", "duy"],
    "4 ảnh",
    PHONE,
  );
  await look(host, "lobby");
  await host.locator('[data-slot="start-session"]').click();
  await look(host, "start-dialog");
  await host.keyboard.press("Escape");

  await startSession(everyone);
  await expect(host.locator('[data-slot="countdown"]')).toBeVisible({ timeout: 20_000 });
  await look(host, "booth");
  await expect(host.locator('[data-slot="booth-result"]')).toBeVisible({ timeout: 60_000 });
  await look(host, "result");
  await host.locator('[data-slot="booth-leave"]').click();
  await expectInLobby(host);
  await host.getByRole("link", { name: "Gallery", exact: true }).filter({ visible: true }).click();
  await expect(host.locator('[data-slot="gallery-strip-card"]')).toHaveCount(1);
  await look(host, "gallery");
  await host.goto("/room");
  await expect(host.locator('[data-slot="create-room"]')).toBeVisible();
  await look(host, "new-room");
  await host.goto(`/room/${roomId}`);
  await expect(host.locator('[data-slot="preview-video"]')).toBeVisible();
  await look(host, "prejoin");
});
