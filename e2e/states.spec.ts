import { expect, type Page, type Route } from "@playwright/test";
import { newPage, signInAs, test } from "./helpers";
import { expectAccessible } from "./page-health";
import { t } from "./vi";

// The states of a screen that a good day never shows: loading, empty, failed. The strips are made
// up here, so no session has to be taken.

const PICTURE = "/e2e-shot.svg";
const SHOT_ID = "e2e-shot";
const isStripList = (url: URL) => url.pathname === "/api/strips";

const layer = {
  id: "layer",
  shot: { userId: "someone", round: 1, shotId: SHOT_ID },
  placement: { x: 0.5, y: 0.5, scale: 1, row: "front", mirrored: false },
  filter: null,
  face: null,
  accessories: [],
};

const strip = {
  id: "00000000-0000-4000-8000-000000000001",
  kind: "personal",
  createdAt: "2026-12-11T04:09:00.000Z",
  mine: true,
  saved: true,
  expiresAt: null,
  doc: {
    version: 1,
    mode: "per-person",
    frame: {
      version: 1,
      width: 600,
      height: 1000,
      overlay: "",
      slots: [{ x: 50, y: 50, width: 500, height: 800, radius: 0 }],
    },
    members: ["someone"],
    rounds: 1,
    slots: [{ index: 0, round: 1, scene: null, layers: [layer] }],
    decor: [],
  },
  shotUrls: { [SHOT_ID]: PICTURE },
  maskUrls: {},
  assetUrls: {},
};

const answerWith = (strips: unknown[]) => (route: Route) => route.fulfill({ json: { strips } });

async function showPictures(page: Page) {
  const body = '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"/>';
  await page.route(`**${PICTURE}`, (route) =>
    route.fulfill({ contentType: "image/svg+xml", body }),
  );
}

// The alt text of a strip starts with "Strip", so the label starts with the same words.
const openButton = (page: Page) =>
  page.getByRole("button", {
    name: new RegExp(`^${t("gallery.stripCard.open", { alt: "Strip" })}`, "i"),
  });

test("gallery: loading, then failed, then empty", async ({ browser }) => {
  const page = await signInAs(browser, "an");
  let answer: ((route: Route) => Promise<void>) | null = null;
  let held: Route | null = null;
  await page.route(isStripList, async (route) => {
    if (answer) await answer(route);
    else held = route;
  });

  await page.goto("/gallery");
  await expect(page.getByRole("status", { name: t("gallery.cardsLoading.label") })).toBeVisible();
  await expectAccessible(page);

  await expect.poll(() => held !== null).toBe(true);
  await held!.fulfill({ status: 500, json: {} });
  await expect(page.getByText(t("gallery.grid.errorTitle"))).toBeVisible();
  await expectAccessible(page);

  answer = answerWith([]);
  await page.getByRole("button", { name: t("gallery.grid.retry") }).click();
  await expect(page.getByText(t("gallery.personalGallery.emptyTitle"))).toBeVisible();
});

for (const { name, path, signedIn } of [
  { name: "gallery", path: "/gallery", signedIn: true },
  { name: "home", path: "/", signedIn: false },
]) {
  test(`${name}: a strip whose photos do not load, tried again, then opened`, async ({
    browser,
  }) => {
    const page = signedIn ? await signInAs(browser, "an") : await newPage(browser);
    await page.route(isStripList, answerWith([strip]));
    await page.route(`**${PICTURE}`, (route) => route.abort());

    await page.goto(path);
    const failed = page.locator('[data-slot="strip-thumbnail-failed"]');
    await expect(failed).toBeVisible();
    await expectAccessible(page);

    await page.unroute(`**${PICTURE}`);
    await showPictures(page);
    await failed.getByRole("button", { name: t("gallery.stripThumbnail.retry") }).click();
    // Trying again is not opening.
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.locator('img[alt^="Strip"]')).toBeVisible();

    await openButton(page).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expectAccessible(page);
  });
}

test("home: no strip yet", async ({ browser }) => {
  const page = await newPage(browser);
  await page.route(isStripList, answerWith([]));
  await page.goto("/");
  await expect(page.getByText(t("gallery.recentStripsRow.empty"))).toBeVisible();
});

test("studio: a strip that is not there, then one that does not load", async ({ browser }) => {
  const page = await signInAs(browser, "an");
  await page.route(isStripList, answerWith([]));
  await page.goto(`/studio?stripId=${strip.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expectAccessible(page);

  await page.unroute(isStripList);
  await page.route(isStripList, (route) => route.fulfill({ status: 500, json: {} }));
  await page.reload();
  await expect(page.getByRole("button", { name: t("studio.studio.notice.retry") })).toBeVisible();
});

test("pages outside a room", async ({ browser }) => {
  const visitor = await newPage(browser);
  for (const path of ["/login", "/privacy", "/open-in-browser", "/no-such-page"]) {
    await visitor.goto(path);
    await expect(visitor.getByRole("heading").first()).toBeVisible();
    await expectAccessible(visitor);
  }
  const member = await signInAs(browser, "an");
  await expect(member.locator('[data-slot="create-room"]')).toBeVisible();
});
