import { expect } from "@playwright/test";
import {
  dismissIntro,
  enterFromPrejoin,
  expectInLobby,
  gather,
  signInAs,
  startSession,
  test,
} from "./helpers";

test("three people shoot; a fourth joins meanwhile and waits", async ({ browser }) => {
  test.setTimeout(180_000);
  const { roomId, everyone } = await gather(browser, ["an", "binh", "chi"], "6 ảnh");
  await startSession(everyone);

  const duy = await signInAs(browser, "duy", `/room/${roomId}`);
  await enterFromPrejoin(duy);
  await expectInLobby(duy);
  await dismissIntro(duy);
  await expect(duy.getByText("Nhóm đang chụp.")).toBeVisible();

  // The running rounds are not disturbed: two rounds of three.
  for (const page of everyone) {
    const strip = page.locator('[data-slot="booth-result"]');
    await expect(strip).toBeVisible({ timeout: 60_000 });
    await expect(strip.locator('[data-slot="strip-shot"]')).toHaveCount(6);
    await page.locator('[data-slot="booth-leave"]').click();
    await expectInLobby(page);
  }
  // Six slots do not suit four people any more.
  await expect(duy.getByText("Nhóm đang chụp.")).toHaveCount(0);
  await expect(duy.locator('[data-slot="frame-mismatch"]')).toContainText("cho 4 người");

  // The newcomer learns that there is a strip, but gets none of its pictures.
  const [an] = everyone;
  for (const page of [an!, duy])
    await page
      .getByRole("link", { name: "Gallery", exact: true })
      .filter({ visible: true })
      .click();
  const gallery = (page: typeof duy) => page.locator("main").filter({ visible: true });
  await expect(gallery(an!).locator('[data-slot="gallery-strip-card"]')).toHaveCount(1);
  await expect(gallery(duy)).toContainText("Không có mặt bạn");
  const strips = await duy.evaluate(async (id) => {
    const response = await fetch(`/api/strips?roomId=${id}&size=full`);
    return (await response.json()).strips;
  }, roomId);
  expect(strips).toHaveLength(1);
  expect(strips[0]).toMatchObject({ mine: false });
  expect(strips[0]).not.toHaveProperty("doc");
  expect(strips[0]).not.toHaveProperty("shotUrls");
});
