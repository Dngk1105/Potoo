import { expect, test, type Browser, type Page } from "@playwright/test";

const SAMPLE_USERS = ["An (host)", "Binh", "Chi", "Duy"] as const;

async function signInAs(browser: Browser, label: (typeof SAMPLE_USERS)[number]): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("/login?next=/room");
  await page.locator('[data-slot="sample-signin-button"]', { hasText: label }).click();
  // A glob would also match /login?next=/room.
  await page.waitForURL((url) => url.pathname === "/room");
  return page;
}

test("four sample users sign in with fake cameras and join one room", async ({ browser }) => {
  const [host, ...members] = await Promise.all(SAMPLE_USERS.map((u) => signInAs(browser, u)));

  await host.locator('[data-slot="create-room-button"]').click();
  const pinText = await host.locator('[data-slot="created-room-pin"]').innerText();
  const pin = pinText.replace(/\D/g, "");
  expect(pin).toHaveLength(6);
  await host.locator('[data-slot="enter-created-room-button"]').click();
  await host.waitForURL(/\/room\/[^/]+\/lobby/);
  const roomUrl = host.url();

  for (const page of members) {
    await page.locator("#join-room-code-input").fill(pin);
    await page.locator('[data-slot="join-room-button"]').click();
    await page.waitForURL(/\/room\/[^/]+\/lobby/);
    expect(page.url().split("?")[0]).toBe(roomUrl.split("?")[0]);
  }
});
