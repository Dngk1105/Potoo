import { expect, test, type Browser, type Locator, type Page } from "@playwright/test";

const USERS = { an: "An (host)", binh: "Binh" } as const;

async function signInAs(browser: Browser, user: keyof typeof USERS) {
  const context = await browser.newContext({ permissions: ["camera", "microphone"] });
  const page = await context.newPage();
  await page.goto("/login?next=/room");
  await page.locator('[data-slot="sample-signin-button"]', { hasText: USERS[user] }).click();
  // A glob would also match /login?next=/room.
  await page.waitForURL((url) => url.pathname === "/room");
  return page;
}

/** From inside the page: the API refuses cookie requests without a same-origin Origin header. */
function post(page: Page, url: string, body: unknown) {
  return page.evaluate(
    async ([target, json]) => {
      const headers = { "content-type": "application/json" };
      return (await fetch(target!, { method: "POST", headers, body: json })).json();
    },
    [url, JSON.stringify(body)],
  );
}

async function enter(page: Page, roomId: string) {
  await page.goto(`/room/${roomId}/lobby-next`);
  const status = page.locator('[data-slot="call-status"]').filter({ visible: true });
  await expect(status).toHaveText("Đã kết nối", { timeout: 20_000 });
  await page.locator('[data-slot="camera-toggle"]').click();
  await expect(tiles(page).locator("video")).not.toHaveCount(0);
}

// Pages left behind stay in the DOM, hidden (cacheComponents), so look at visible tiles only.
const tiles = (page: Page): Locator =>
  page.locator('[data-slot="participant-tile"]').filter({ visible: true });
const friend = (page: Page) => tiles(page).filter({ hasNotText: "(bạn)" });
const self = (page: Page) => tiles(page).filter({ hasText: "(bạn)" });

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
  const [an, binh] = await Promise.all([signInAs(browser, "an"), signInAs(browser, "binh")]);
  const { roomId, pin } = await post(an, "/api/rooms", {});
  expect(await post(binh, "/api/rooms/join", { pin })).toEqual({ roomId });
  await Promise.all([enter(an, roomId), enter(binh, roomId)]);

  // Own camera at shot size; the friend arrives in the small version.
  const width = (tile: Locator) =>
    tile.locator("video").evaluate((video: HTMLVideoElement) => video.videoWidth);
  await expect.poll(() => width(self(an))).toBe(1280);
  await expect.poll(() => width(friend(an))).toBeGreaterThan(0);
  await an.waitForTimeout(3000);
  expect(await width(friend(an))).toBeLessThanOrEqual(640);

  await binh.locator('[data-slot="mic-toggle"]').click();
  const heard = () =>
    an.evaluate(() => [...document.querySelectorAll("audio")].map((audio) => !audio.paused));
  await expect.poll(heard).toEqual([true]);

  const status = friend(binh).locator('[data-slot="participant-status"]');
  await expect(status).toHaveText("Chưa READY");
  await an.locator('[data-slot="ready-toggle"]').click();
  await expect(status).toHaveText("READY");

  // Visit every page once first: the dev server compiles pages on their first visit.
  await watchFrames(an);
  for (const [link, seenByFriend] of [
    ["Gallery", "Đang xem gallery"],
    ["Studio", "Đang ở studio"],
  ] as const) {
    await an.getByRole("link", { name: link, exact: true }).filter({ visible: true }).click();
    await expect(an.locator('[data-slot="call-dock"] video')).toHaveCount(2);
    await expect(status).toHaveText(seenByFriend);
    await an.waitForTimeout(1500);
    await an.getByRole("link", { name: "Về lobby" }).click();
    await expect(an.locator('[data-slot="call-dock"]')).toHaveCount(0);
    await expect(friend(an).locator("video")).toBeVisible();
    await expect(status).toHaveText("Chưa READY"); // READY was lost on the way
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
