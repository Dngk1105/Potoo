import { expect, type Locator, type Page } from "@playwright/test";
import { expectInLobby, gather, startSession, test } from "./helpers";
import { t } from "./vi";

const studio = (page: Page) => page.locator('[data-slot="studio-page"]').filter({ visible: true });
const decor = (scope: Locator) => scope.locator('[data-slot="strip-decor"]');
const saved = (page: Page) => studio(page).locator('[data-slot="studio-save-status"]');
const draftStrip = (page: Page) =>
  page.locator('[data-slot="draft-strip"]').filter({ visible: true });
const places = (strip: Locator) =>
  decor(strip).evaluateAll((items) => items.map((item) => item.getAttribute("transform")));
/** Which photo is in which slot, without the part of the address that expires. */
const photos = (strip: Locator) =>
  strip
    .locator('[data-slot="strip-shot"]')
    .evaluateAll((items) => items.map((item) => item.getAttribute("href")!.split("?")[0]));

async function addText(page: Page, value: string) {
  // A draft has only these tools, so no tabs.
  const tab = studio(page).getByRole("tab", { name: t("studio.studio.stripEditor.decorTab") });
  if (await tab.isVisible()) await tab.click();
  await studio(page).locator('[data-slot="studio-add-text"]').click();
  await studio(page).getByLabel(t("studio.studio.textTools.content")).fill(value);
}

test("the host decorates the draft, the member sees it; a saved strip keeps its edits", async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const { host, members, everyone } = await gather(browser, ["an", "binh"], "2 ảnh");
  const binh = members[0]!;

  await test.step("draft", async () => {
    await host.locator('a[href$="/studio"][href^="/room/"]').filter({ visible: true }).click();
    await addText(host, "Hè 2026");
    await studio(host)
      .getByRole("button", {
        name: t("studio.studio.decorTools.addSticker", {
          label: t("studio.catalog.stickers.heart"),
        }),
      })
      .click();
    // With the day at the foot of the strip.
    await expect(decor(draftStrip(binh))).toHaveCount(3);
    await expect(draftStrip(binh)).toContainText("Hè 2026");
    await expect(saved(host)).toHaveText(t("studio.studio.stripEditor.statusSaved"));
    await studio(host)
      .getByRole("link", { name: t("shell.roomStudio.backToLobby") })
      .click();
    await expectInLobby(host);
    await expect(decor(draftStrip(host))).toHaveCount(3);
    expect(await places(draftStrip(host))).toEqual(await places(draftStrip(binh)));
  });

  await test.step("the decor is on the strip that comes out", async () => {
    await startSession(everyone);
    const result = binh.locator('[data-slot="booth-result"]');
    await expect(result).toContainText("Hè 2026", { timeout: 60_000 });
  });

  await test.step("edit a copy, close, open again", async () => {
    await binh.getByRole("link", { name: t("booth.boothResult.galleryLink") }).click();
    await binh.locator('[data-slot="gallery-edit-button"]').click();
    const page = studio(binh);
    await expect(page.locator('[data-slot="strip-shot"]')).toHaveCount(2);
    const before = await photos(page);
    await page
      .locator('[data-slot="strip-slot"]')
      .first()
      .click({ position: { x: 5, y: 5 } });
    await page.locator('[data-slot="studio-swap"]').click();
    await page
      .locator('[data-slot="strip-slot"]')
      .nth(1)
      .click({ position: { x: 5, y: 5 } });
    await addText(binh, "Của Binh");
    await expect(saved(binh)).toHaveText(t("studio.studio.stripEditor.statusSaved"));

    await binh.goto(binh.url().replace(/\/room\/[^/]+/, ""));
    await expect(decor(page)).toHaveCount(4);
    await expect(page).toContainText("Của Binh");
    expect(await photos(page)).toEqual([before[1], before[0]]);

    await page
      .locator('[data-slot="strip-slot"]')
      .first()
      .click({ position: { x: 5, y: 5 } });
    await page.getByRole("button", { name: t("studio.catalog.filters.bw") }).click();
    await expect(page.locator('[data-slot="strip-shot"][style*="grayscale"]')).toHaveCount(1);

    const download = binh.waitForEvent("download");
    await page.locator('[data-slot="studio-download"]').click();
    expect((await download).suggestedFilename()).toMatch(/\.png$/);
  });
});
