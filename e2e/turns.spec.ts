import { expect, type Page } from "@playwright/test";
import { expectBoothChanged, expectInLobby, gather, startSession, test } from "./helpers";
import { t } from "./vi";

const result = (page: Page) => page.locator('[data-slot="booth-result"]');

test("turns: one person at a time takes the slots in order, everybody gets the same strip", async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const { host, members, everyone } = await gather(browser, ["an", "binh"], "4 ảnh");
  const binh = members[0]!;

  await host.getByRole("button", { name: t("lobby.lobbyScreen.changeBooth") }).click();
  await host.getByRole("button", { name: t("lobby.boothSetup.modeTurnsLabel") }).click();
  await host.getByRole("button", { name: t("lobby.boothSetup.done") }).click();
  await expectInLobby(host);
  await expectBoothChanged(binh);
  // Four slots, one round each.
  for (const page of everyone)
    await expect(page.locator('[data-slot="draft-strip"]')).toContainText(
      t("lobby.draftStrip.caption", { name: "4 ảnh", rounds: 4 }),
    );

  await startSession(everyone);
  // Round 1 is An's, round 2 Binh's: both screens say so while it happens.
  for (const page of everyone) {
    await expect(page.locator('[data-slot="turn-of"]')).toContainText("An", { timeout: 30_000 });
    await expect(page.locator('[data-slot="turn-of"]')).toContainText("Binh", { timeout: 30_000 });
  }
  for (const page of everyone) {
    await expect(result(page)).toBeVisible({ timeout: 120_000 });
    await expect(result(page).locator('[data-slot="strip-shot"]')).toHaveCount(4);
  }
  const hrefs = await Promise.all(
    everyone.map((page) =>
      result(page)
        .locator('[data-slot="strip-shot"]')
        .evaluateAll((all) => all.map((one) => new URL(one.getAttribute("href")!).pathname)),
    ),
  );
  expect(hrefs[1]).toEqual(hrefs[0]);
  expect(new Set(hrefs[0]).size).toBe(4);
});
