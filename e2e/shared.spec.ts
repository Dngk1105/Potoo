import { expect } from "@playwright/test";
import { expectBoothChanged, expectInLobby, gather, startSession, test } from "./helpers";
import { t } from "./vi";

test("the whole group in each slot: arranged live, cut out on the strip", async ({
  browser,
}, testInfo) => {
  test.setTimeout(180_000);
  const { host, members, everyone } = await gather(browser, ["an", "binh"], "2 ảnh");
  const binh = members[0]!;

  await host.getByRole("button", { name: t("lobby.lobbyScreen.changeBooth") }).click();
  await host.locator('[data-slot="theme-option"]', { hasText: "Mùa đông" }).click();
  await host.getByRole("button", { name: t("lobby.boothSetup.modeSharedLabel") }).click();
  await host.getByRole("button", { name: t("lobby.boothSetup.done") }).click();
  await expectInLobby(host);
  await expectBoothChanged(binh);
  for (const page of everyone)
    await expect(page.locator('[data-slot="group-stage"]').filter({ visible: true })).toBeVisible();
  await expect(binh.locator('[data-slot="stage-handle"]')).toHaveCount(0);

  const handle = host.getByRole("button", {
    name: t("lobby.handle.spotLabel", { name: "An" }),
  });
  await handle.focus();
  const before = await handle.getAttribute("style");
  await handle.press("ArrowRight");
  await expect(handle).not.toHaveAttribute("style", before!);
  // By hand: from the middle of the stage, whoever is nearest moves along.
  const stage = (await host
    .locator('[data-slot="group-stage"]')
    .filter({ visible: true })
    .boundingBox())!;
  const dragged = await handle.getAttribute("style");
  await host.mouse.move(stage.x + stage.width * 0.36, stage.y + stage.height * 0.6);
  await host.mouse.down();
  await host.mouse.move(stage.x + stage.width * 0.2, stage.y + stage.height * 0.4, { steps: 5 });
  await host.mouse.up();
  await expect(handle).not.toHaveAttribute("style", dragged!);
  await host.getByRole("button", { name: t("lobby.sceneButton.changeScene") }).click();

  // The models are downloaded first.
  const isDrawn = () =>
    binh
      .locator('[data-slot="group-stage"]')
      .filter({ visible: true })
      .evaluate((element) => {
        const canvas = element as HTMLCanvasElement;
        const pixel = canvas.getContext("2d")!.getImageData(10, 10, 1, 1).data;
        return pixel[3] === 255;
      });
  await expect.poll(isDrawn, { timeout: 30_000 }).toBe(true);
  // The page can cut people out too, but that took the whole page down to 5 pictures a second.
  for (const page of everyone)
    await expect(
      page.locator('[data-slot="group-stage"]').filter({ visible: true }),
    ).toHaveAttribute("data-cut-place", "worker");
  await host.screenshot({ path: testInfo.outputPath("lobby.png"), fullPage: true });

  await startSession(everyone);
  await expect(binh.locator('[data-slot="group-stage"]').filter({ visible: true })).toBeVisible();
  // The breath and the pose before it take 4.5 seconds.
  await expect(host.locator('[data-slot="countdown"]')).toBeVisible({ timeout: 15_000 });
  await host.screenshot({ path: testInfo.outputPath("booth.png"), fullPage: true });
  for (const page of everyone) {
    const result = page.locator('[data-slot="booth-result"]');
    await expect(result).toBeVisible({ timeout: 60_000 });
    await expect(result.locator('[data-slot="strip-shot"][href^="blob:"]')).toHaveCount(4, {
      timeout: 20_000,
    });
    // Per slot: the background and the snow in front.
    await expect(result.locator('[data-slot="strip-scene"]')).toHaveCount(4);
  }
  await host.screenshot({ path: testInfo.outputPath("strip.png"), fullPage: true });
});
