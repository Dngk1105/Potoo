import { expect, type Locator, type Page } from "@playwright/test";
import {
  chooseFrame,
  createRoom,
  dismissIntro,
  enterFromPrejoin,
  expectInLobby,
  signInAs,
  test,
} from "./helpers";
import { t } from "./vi";

// The app appends this after the name on the viewer's own tile; trimmed to match the text in the DOM.
const youLabel = t("room.participantTile.you").trim();

// Pages left behind stay in the DOM, hidden (cacheComponents), so look at visible tiles only.
const tiles = (page: Page): Locator =>
  page.locator('[data-slot="participant-tile"]').filter({ visible: true });
const friend = (page: Page) => tiles(page).filter({ hasNotText: youLabel });
const self = (page: Page) => tiles(page).filter({ hasText: youLabel });

/** Record every frame the friend's video shows, so a freeze or a replaced element can be seen. */
async function watchFrames(page: Page) {
  await friend(page)
    .locator("video")
    .evaluate((video: HTMLVideoElement) => {
      const watch = { video, frames: [] as number[], emptied: 0 };
      Object.assign(window, { watch });
      video.addEventListener("emptied", () => watch.emptied++);
      const onFrame = (now: number) => {
        watch.frames.push(now);
        video.requestVideoFrameCallback(onFrame);
      };
      video.requestVideoFrameCallback(onFrame);
    });
}

test("the call keeps running through lobby, gallery, studio, lobby", async ({ browser }) => {
  const an = await signInAs(browser, "an");
  const roomId = await createRoom(an);
  await enterFromPrejoin(an);
  await chooseFrame(an, "4 ảnh");
  const binh = await signInAs(browser, "binh", `/room/${roomId}`);
  await enterFromPrejoin(binh);
  await expectInLobby(binh);
  await dismissIntro(binh);

  // Own camera at shot size; the friend arrives in the small version.
  const width = (tile: Locator) =>
    tile.locator("video").evaluate((video: HTMLVideoElement) => video.videoWidth);
  await expect.poll(() => width(self(an))).toBe(1280);
  await expect.poll(() => width(friend(an))).toBeGreaterThan(0);
  await an.waitForTimeout(3000);
  expect(await width(friend(an))).toBeLessThanOrEqual(640);

  const heard = () =>
    an.evaluate(() => [...document.querySelectorAll("audio")].map((audio) => !audio.paused));
  await expect.poll(heard).toEqual([true]);

  const status = friend(binh).locator('[data-slot="participant-status"]');
  await expect(status).toHaveText(t("room.participantTile.placeLobby"));
  await an.locator('[data-slot="ready-toggle"]').click();
  await expect(status).toHaveText(t("room.participantTile.ready"));

  // Visit every page once first: the dev server compiles pages on their first visit.
  await watchFrames(an);
  for (const [link, seenByFriend] of [
    [t("room.roomHeader.pageGallery"), t("room.participantTile.placeGallery")],
    [t("room.roomHeader.pageStudio"), t("room.participantTile.placeStudio")],
  ] as const) {
    await an.getByRole("link", { name: link, exact: true }).filter({ visible: true }).click();
    await expect(an.locator('[data-slot="call-dock"] video')).toHaveCount(2);
    await expect(status).toHaveText(seenByFriend);
    await an.waitForTimeout(1500);
    await an
      .locator('[data-slot="call-dock"]')
      .getByRole("link", { name: t("room.callDock.lobby") })
      .click();
    await expect(an.locator('[data-slot="call-dock"]')).toHaveCount(0);
    await expect(friend(an).locator("video")).toBeVisible();
    await expect(status).toHaveText(t("room.participantTile.placeLobby")); // READY was lost on the way
    await an.waitForTimeout(1500);
  }

  const result = await an.evaluate(() => {
    const { watch } = window as unknown as {
      watch: { video: HTMLVideoElement; frames: number[]; emptied: number };
    };
    const gaps = watch.frames.slice(1).map((time, i) => time - watch.frames[i]!);
    return {
      sameElement: watch.video.isConnected && !watch.video.paused,
      emptied: watch.emptied,
      frames: watch.frames.length,
      longestGap: Math.max(...gaps),
    };
  });
  console.log(result);
  expect(result).toMatchObject({ sameElement: true, emptied: 0 });
  expect(result.frames).toBeGreaterThan(30);
  expect(result.longestGap).toBeLessThan(700);
});
