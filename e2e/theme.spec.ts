import { expect, type Page } from "@playwright/test";
import { expectBoothChanged, expectInLobby, gather, startSession, test } from "./helpers";
import { t } from "./vi";

const colorOf = (page: Page) =>
  page
    .locator('[data-slot="theme"]')
    .filter({ visible: true })
    .evaluate((element) => getComputedStyle(element).backgroundColor);

test("the host chooses a theme: everyone's lobby, poses and strip change", async ({ browser }) => {
  test.setTimeout(150_000);
  const { host, members, everyone } = await gather(browser, ["an", "binh"], "2 ảnh");
  const binh = members[0]!;
  const plain = await colorOf(binh);

  await host.getByRole("button", { name: t("lobby.lobbyScreen.changeBooth") }).click();
  await host.locator('[data-slot="theme-option"]', { hasText: "Mùa đông" }).click();
  await expect.poll(() => colorOf(host)).not.toBe(plain);
  await expect(host.locator('[data-slot="theme"]').filter({ visible: true })).toHaveAttribute(
    "data-theme",
    "Mùa đông",
  );
  await expect.poll(() => colorOf(binh)).toBe(plain);

  await host.getByRole("button", { name: t("lobby.boothSetup.cancel") }).click();
  await expect.poll(() => colorOf(host)).toBe(plain);

  await host.getByRole("button", { name: t("lobby.lobbyScreen.changeBooth") }).click();
  await host.locator('[data-slot="theme-option"]', { hasText: "Mùa đông" }).click();
  await expect.poll(() => colorOf(host)).not.toBe(plain);
  await host.getByRole("button", { name: t("lobby.boothSetup.done") }).click();
  await expectInLobby(host);

  await expectBoothChanged(binh);
  for (const page of everyone) {
    await expect.poll(() => colorOf(page)).not.toBe(plain);
    await expect(page.locator('[data-slot="draft-strip"]')).toContainText("Mùa đông năm ấy");
  }

  await startSession(everyone);
  await expect(binh.getByRole("heading", { name: "Ném tuyết vào camera" })).toBeVisible();
  const result = binh.locator('[data-slot="booth-result"]');
  await expect(result).toContainText("Mùa đông năm ấy", { timeout: 60_000 });
  await expect(result.locator('image[href="/themes/winter/frame-2.svg"]')).toHaveCount(1);
});
