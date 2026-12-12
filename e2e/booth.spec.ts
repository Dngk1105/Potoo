import { expect, type Page } from "@playwright/test";
import { expectInLobby, gather, startSession, test } from "./helpers";
import { t } from "./vi";

const result = (page: Page) => page.locator('[data-slot="booth-result"]');

/** The finished strip as this browser shows it, without the part of the address that expires. */
async function readStrip(page: Page) {
  const shots = result(page).locator('[data-slot="strip-shot"]');
  await expect(shots).toHaveCount(8);
  return shots.evaluateAll((elements) =>
    Promise.all(
      elements.map(async (element) => {
        const href = element.getAttribute("href")!;
        const image = new Image();
        image.src = href;
        await image.decode();
        const place = ["x", "y", "width", "height"].map((name) => element.getAttribute(name));
        return { path: new URL(href).pathname, size: image.naturalWidth, place };
      }),
    ),
  );
}

test("four people take an 8-slot strip, twice", async ({ browser }) => {
  test.setTimeout(240_000);
  const { everyone } = await gather(browser, ["an", "binh", "chi", "duy"], "8 ảnh");

  const strips: unknown[] = [];
  for (let session = 0; session < 2; session++) {
    await startSession(everyone);
    for (const page of everyone) await expect(result(page)).toBeVisible({ timeout: 60_000 });
    const seen = await Promise.all(everyone.map(readStrip));
    for (const strip of seen) expect(strip).toEqual(seen[0]);
    expect(new Set(seen[0]!.map(({ path }) => path)).size).toBe(8);
    for (const { size } of seen[0]!) expect(size).toBe(1280);
    strips.push(seen[0]);

    for (const page of everyone) {
      await page.locator('[data-slot="save-strip"]').click();
      await expect(page.locator('[data-slot="save-strip"]')).toHaveText(
        t("booth.boothResult.saveDone"),
      );
      await page.locator('[data-slot="booth-leave"]').click();
      await expectInLobby(page);
    }
  }
  expect(strips[0]).not.toEqual(strips[1]);
});

test("a camera that is off: the host sees who is missing and takes the round again", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const { host, members, everyone } = await gather(browser, ["an", "binh"], "2 ảnh");
  const binh = members[0]!;
  await startSession(everyone);
  const toggle = binh.locator('[data-slot="camera-toggle"]').filter({ visible: true });
  await toggle.click();
  await expect(binh.getByText(t("booth.boothStage.cameraMissed"))).toBeVisible({ timeout: 20_000 });

  const stuck = host.locator('[data-slot="round-stuck"]');
  // The name is followed by a role suffix, so check the sentence up to the name only.
  const missing = t("booth.stuckRound.missing", { names: "@" }).split("@")[0] + "Binh";
  await expect(stuck).toContainText(missing, { timeout: 30_000 });
  await toggle.click();
  await expect(toggle).toHaveText(t("room.deviceButtons.turnCameraOff"));
  await host.locator('[data-slot="retry-round"]').click();
  await expect(stuck).toHaveCount(0);
  for (const page of everyone) await expect(result(page)).toBeVisible({ timeout: 40_000 });
});

test("someone leaves during a session: no strip, back to the lobby", async ({ browser }) => {
  test.setTimeout(120_000);
  const { roomId, host, members, everyone } = await gather(browser, ["an", "binh"], "2 ảnh");
  await startSession(everyone);
  // Somebody leaving the room ends the session for everyone.
  await members[0]!.evaluate(async (id) => {
    const headers = { "content-type": "application/json" };
    await fetch(`/api/rooms/${id}/leave`, { method: "POST", headers, body: "{}" });
  }, roomId);
  await expect(host.getByRole("heading", { name: t("booth.cancelled.title") })).toBeVisible();
  await host.locator('[data-slot="booth-leave"]').click();
  await expectInLobby(host);
});

test("'Chụp lại': each person presses once and the next session starts by itself", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const { host, members, everyone } = await gather(browser, ["an", "binh"], "2 ảnh");
  const binh = members[0]!;
  await startSession(everyone);
  for (const page of everyone) await expect(result(page)).toBeVisible({ timeout: 60_000 });
  const first = await result(host).locator('[data-slot="strip-shot"]').first().getAttribute("href");

  // One press is not enough; the other one is named.
  await binh.locator('[data-slot="shoot-again"]').click();
  await expect(binh.locator('[data-slot="again-waiting"]')).toContainText("An");
  await expect(result(host)).toBeVisible();
  await host.locator('[data-slot="shoot-again"]').click();

  // The same frame and mode, a new strip, no trip through the lobby.
  for (const page of everyone) {
    await expect(result(page).locator('[data-slot="strip-shot"]').first()).not.toHaveAttribute(
      "href",
      first!,
      { timeout: 90_000 },
    );
    await expect(result(page).locator('[data-slot="strip-shot"]')).toHaveCount(2);
  }
});
