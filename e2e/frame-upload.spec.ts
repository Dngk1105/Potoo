import { expect, type Page } from "@playwright/test";
import {
  chooseFrame,
  createRoom,
  expectBoothChanged,
  enterFromPrejoin,
  gather,
  signInAs,
  startSession,
  test,
} from "./helpers";
import { t } from "./vi";

/** A dark PNG with two see-through holes, one above the other. */
async function makeFrame(page: Page): Promise<Buffer> {
  const url = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 1000;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "navy";
    context.fillRect(0, 0, 600, 1000);
    context.clearRect(50, 50, 500, 400);
    context.clearRect(50, 500, 500, 400);
    return canvas.toDataURL("image/png");
  });
  return Buffer.from(url.split(",")[1]!, "base64");
}

test("the host uploads a frame, the room takes a strip with it, others cannot choose it", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const { host, members, everyone } = await gather(browser, ["an", "binh"], "2 ảnh");
  const binh = members[0]!;
  const name = `Khung ${Date.now()}`;

  await host.getByRole("button", { name: t("lobby.lobbyScreen.changeBooth") }).click();
  const file = host.locator('[data-slot="frame-file"]');
  await file.setInputFiles({
    name: "khung.png",
    mimeType: "image/png",
    buffer: Buffer.from("not a picture"),
  });
  await expect(host.getByRole("alert").filter({ hasText: "Không đọc được" })).toBeVisible();
  await file.setInputFiles({
    name: `${name}.png`,
    mimeType: "image/png",
    buffer: await makeFrame(host),
  });
  await chooseFrame(host, name);

  const draft = binh.locator('[data-slot="draft-strip"]').filter({ visible: true });
  await expect(draft).toContainText(name);
  await expect(draft.locator('image[href*="/assets/"]')).toHaveCount(1);

  await expectBoothChanged(binh);
  await startSession(everyone);
  for (const page of everyone) {
    const result = page.locator('[data-slot="booth-result"]');
    await expect(result).toBeVisible({ timeout: 60_000 });
    await expect(result.locator('[data-slot="strip-shot"]')).toHaveCount(2);
    await expect(result.locator('image[href*="/assets/"]')).toHaveCount(1);
  }

  // Binh's own room, while still knowing the frame from An's.
  const other = await signInAs(browser, "binh");
  await createRoom(other);
  await enterFromPrejoin(other);
  await other.getByRole("button", { name: t("lobby.lobbyScreen.changeBooth") }).click();
  await expect(other.locator('[data-slot="frame-option"]').first()).toBeVisible();
  await expect(other.locator('[data-slot="frame-option"]', { hasText: name })).toHaveCount(0);
});
