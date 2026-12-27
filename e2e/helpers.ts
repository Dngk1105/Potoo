import {
  test as base,
  expect,
  type Browser,
  type BrowserContext,
  type BrowserContextOptions,
  type Page,
} from "@playwright/test";
import { problemsOfOpenPages, watchErrors } from "./page-health";
import { t } from "./vi";

/**
 * Around every test. Fails it on an error in the console, an uncaught error, or an accessibility
 * problem of a page that is open at the end. Then closes what it opened: rooms left running slow
 * down the tests after it.
 */
export const test = base.extend<{ healthyPages: void }>({
  healthyPages: [
    async ({ browser }, use, testInfo) => {
      const problems: string[] = [];
      const watch = (context: BrowserContext) => watchErrors(context, problems);
      browser.on("context", watch);
      await use();
      browser.off("context", watch);
      const contexts = browser.contexts();
      // A test that failed stopped anywhere, so its pages say nothing.
      const passed = testInfo.status === testInfo.expectedStatus;
      if (passed) problems.push(...(await problemsOfOpenPages(contexts)));
      await Promise.all(contexts.map((context) => context.close()));
      if (passed) expect(problems, "Errors on the pages of this test").toEqual([]);
    },
    { auto: true },
  ],
});

const USERS = { an: "An (host)", binh: "Binh", chi: "Chi", duy: "Duy" } as const;
export type User = keyof typeof USERS;

export async function newPage(
  browser: Browser,
  options: BrowserContextOptions = {},
): Promise<Page> {
  const context = await browser.newContext({ permissions: ["camera", "microphone"], ...options });
  return context.newPage();
}

/**
 * Worker 0 uses the four sample accounts; worker n uses its hidden copies `wn-<name>@potoo.test`
 * (supabase/seed.sql), so that workers never share an account and can run side by side.
 */
function workerEmail(user: User): string | null {
  const index = test.info().parallelIndex;
  return index === 0 ? null : `w${index}-${user}@potoo.test`;
}

/** On the login page already. */
export async function pickUser(page: Page, user: User) {
  const email = workerEmail(user);
  if (email) {
    // Arriving from a redirect, the page may still be on its way to /login.
    await page.waitForURL((url) => url.pathname === "/login");
    const url = new URL(page.url());
    url.searchParams.set("sample", email);
    await page.goto(url.toString());
  }
  const label = email ?? USERS[user];
  await page.locator('[data-slot="sample-signin-button"]', { hasText: label }).click();
}

export async function signInAs(
  browser: Browser,
  user: User,
  landOn = "/room",
  options: BrowserContextOptions = {},
) {
  const page = await newPage(browser, options);
  const email = workerEmail(user);
  const sample = email ? `&sample=${email}` : "";
  await page.goto(`/login?next=${landOn}${sample}`);
  await page
    .locator('[data-slot="sample-signin-button"]', { hasText: email ?? USERS[user] })
    .click();
  // A glob would also match /login?next=...
  await page.waitForURL((url) => url.pathname === landOn);
  return page;
}

/** Host, on /room. Ends in the prejoin of the new room. */
export async function createRoom(page: Page, options: { name?: string; approve?: boolean } = {}) {
  if (options.name) await page.getByLabel(t("room.createRoom.nameLabel")).fill(options.name);
  // Approval is on by default; every helper user skips it except the tests about approval.
  if (!options.approve) {
    await page.getByText(t("room.createRoom.options")).click();
    await page.getByRole("button", { name: t("room.createRoom.joinsDirect") }).click();
  }
  await page.locator('[data-slot="create-room"]').click();
  await page.waitForURL(/\/room\/[0-9a-f-]{36}$/);
  return new URL(page.url()).pathname.split("/")[2]!;
}

/** From prejoin to the lobby, waiting until the camera is on so that it is on there too. */
export async function enterFromPrejoin(page: Page, name?: string) {
  await expect(page.locator('[data-slot="preview-video"]')).toBeVisible({ timeout: 20_000 });
  if (name) await page.getByLabel(t("room.prejoinForm.nameLabel")).fill(name);
  await page.locator('[data-slot="prejoin-enter"]').click();
}

export async function chooseFrame(page: Page, name: string) {
  const setup = page.locator('[data-slot="booth-setup"]');
  const change = page.getByRole("button", { name: t("lobby.lobbyScreen.changeBooth") });
  await expect(setup.or(change).first()).toBeVisible({ timeout: 20_000 });
  if (!(await setup.isVisible())) await change.click();
  await page.locator('[data-slot="frame-option"]', { hasText: name }).click();
  await page.getByRole("button", { name: t("lobby.boothSetup.done") }).click();
  await expectInLobby(page);
}

export async function expectInLobby(page: Page) {
  await page.waitForURL(/\/lobby$/);
  // While a page streams in, React keeps a hidden copy of it for a moment.
  const status = page.locator('[data-slot="call-status"]').filter({ visible: true });
  await expect(status).toHaveText(t("room.callStatus.connected"), { timeout: 20_000 });
}

/** A member arriving in the lobby first reads what the booth is. */
export async function dismissIntro(page: Page) {
  await expect(page.getByRole("dialog", { name: t("lobby.boothIntro.title") })).toBeVisible();
  await page.getByRole("button", { name: t("lobby.boothIntro.understood") }).click();
}

/** Later changes of the booth are announced to members. */
export async function expectBoothChanged(page: Page) {
  const notice = page.locator('[data-slot="toast"]', {
    hasText: t("lobby.boothIntro.changedTitle"),
  });
  await expect(notice).toBeVisible();
  await notice.getByRole("button", { name: t("shell.ui.toast.close") }).click();
}

/** The PIN shown in the lobby. */
export async function readPin(page: Page) {
  const badge = page.getByText(/^PIN \d{3} ?\d{3}$/).filter({ visible: true });
  return (await badge.innerText()).replace(/\D/g, "");
}

/** Everyone in one room, in the lobby, READY possible. The first user is the host. */
export async function gather(
  browser: Browser,
  users: readonly User[],
  frame: string,
  options: BrowserContextOptions = {},
) {
  const host = await signInAs(browser, users[0]!, "/room", options);
  const roomId = await createRoom(host);
  await enterFromPrejoin(host);
  await chooseFrame(host, frame);
  const members: Page[] = [];
  for (const user of users.slice(1)) {
    const page = await signInAs(browser, user, `/room/${roomId}`, options);
    await enterFromPrejoin(page);
    await expectInLobby(page);
    await dismissIntro(page);
    members.push(page);
  }
  return { roomId, host, members, everyone: [host, ...members] };
}

export const readyButton = (page: Page) =>
  page.locator('[data-slot="ready-toggle"]').filter({ visible: true });

export async function readyUp(pages: readonly Page[]) {
  for (const page of pages) {
    await readyButton(page).click();
    await expect(readyButton(page)).toHaveAttribute("aria-pressed", "true");
  }
}

/** The host first. Ends with everyone in the booth. */
export async function startSession(everyone: readonly Page[]) {
  await readyUp(everyone);
  await everyone[0]!.locator('[data-slot="start-session"]').click();
  for (const page of everyone) await page.waitForURL(/\/booth$/);
}
