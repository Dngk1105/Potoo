import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, test, type Browser, type Page } from "@playwright/test";
import {
  chooseFrame,
  createRoom,
  enterFromPrejoin,
  expectInLobby,
  gather,
  readPin,
  readyUp,
  signInAs,
  startSession,
} from "../../e2e/helpers";
import { t } from "../../e2e/vi";

// `npm run screens -- v12`: the 20 screens of the V12 wireframe, at its four sizes, named like
// its frames (scr-home, scr-lobby-host, ...) so each picture sits next to the wireframe's.
const OUT = process.env.SCREENS_OUT ?? path.join(tmpdir(), "photobooth-screens-v12");
const SIZES = [
  { name: "mobile", width: 390, height: 844, touch: true },
  { name: "laptop", width: 1366, height: 768, touch: false },
  { name: "fhd", width: 1920, height: 1080, touch: false },
  { name: "qhd", width: 2560, height: 1440, touch: false },
] as const;
type Size = (typeof SIZES)[number];

const options = (size: Size) => ({
  viewport: { width: size.width, height: size.height },
  hasTouch: size.touch,
});

async function shoot(page: Page, size: Size, id: string) {
  const dir = path.join(OUT, size.name);
  mkdirSync(dir, { recursive: true });
  // Particles are caught mid-flight otherwise.
  await expect(page.locator(".pb-fx-particle, .pb-micro-spark, .pb-touch-ripple")).toHaveCount(0);
  await page.screenshot({ path: path.join(dir, `${id}.png`), fullPage: true });
}

async function outside(browser: Browser, size: Size) {
  const guest = await browser.newPage(options(size));
  await guest.goto("/");
  await shoot(guest, size, "scr-home");
  await guest.goto("/login");
  await shoot(guest, size, "scr-login");
  await guest.goto("/open-in-browser?next=/room");
  await shoot(guest, size, "scr-open");
  await guest.close();

  const an = await signInAs(browser, "an", "/gallery", options(size));
  await shoot(an, size, "scr-gallery");
  await an.goto("/room");
  await shoot(an, size, "scr-room");
  const roomId = await createRoom(an, { approve: true });
  await expect(an.locator('[data-slot="preview-video"]')).toBeVisible({ timeout: 20_000 });
  await shoot(an, size, "scr-prejoin");
  await enterFromPrejoin(an);
  await openSetup(an, size);
  await chooseFrame(an, "2 ảnh");
  await shoot(an, size, "scr-lobby-phone");
  const pin = await readPin(an);

  const chi = await signInAs(browser, "chi", "/room", options(size));
  await chi.getByLabel(t("room.findRoom.label")).fill(pin);
  await chi.locator('[data-slot="find-room"]').click();
  await chi.waitForURL(`**/room/${roomId}`);
  await enterFromPrejoin(chi);
  await expect(chi.getByRole("heading", { name: t("room.waitingForHost.title") })).toBeVisible();
  await shoot(chi, size, "scr-wait");
  const requests = an.locator('[data-slot="join-requests"]');
  await requests.getByRole("button", { name: t("room.joinRequests.decline") }).click();
  await expect(chi.getByText(t("room.waitingForHost.notAdmitted"))).toBeVisible({
    timeout: 10_000,
  });
  await shoot(chi, size, "scr-refused");

  await an.locator('[data-slot="leave-room"]').filter({ visible: true }).click();
  await shoot(an, size, "scr-leave");
  await an.locator('[data-slot="close-room"]').click();
  await an.waitForURL(/\/room$/);
  await an.goto(`/room/${roomId}`);
  await shoot(an, size, "scr-gone");
  await an.context().close();
  await chi.context().close();
}

/** The booth setup, opened from the lobby and shot before a frame is chosen. */
async function openSetup(page: Page, size: Size) {
  const setup = page.locator('[data-slot="booth-setup"]');
  const change = page.getByRole("button", { name: t("lobby.lobbyScreen.changeBooth") });
  await expect(setup.or(change).first()).toBeVisible({ timeout: 20_000 });
  if (!(await setup.isVisible())) await change.click();
  await shoot(page, size, "scr-booth-setup");
}

async function together(browser: Browser, size: Size) {
  const { roomId, host, members, everyone } = await gather(
    browser,
    ["an", "binh"],
    "2 ảnh",
    options(size),
  );
  const binh = members[0]!;
  await shoot(host, size, "scr-lobby-host");
  await shoot(binh, size, "scr-lobby-member");

  await startSession(everyone);
  await expect(host.locator('[data-slot="countdown"]')).toBeVisible({ timeout: 20_000 });
  await shoot(host, size, "scr-booth");

  const result = host.locator('[data-slot="booth-result"]');
  await expect(result).toBeVisible({ timeout: 60_000 });
  await shoot(host, size, "scr-result");
  await host.locator('[data-slot="save-strip"]').click();
  await host.goto(`/room/${roomId}/gallery`);
  await host.waitForLoadState("networkidle");
  await shoot(host, size, "scr-room-gallery");
  await host.goto(`/room/${roomId}/studio`);
  await host.waitForLoadState("networkidle");
  await shoot(host, size, "scr-studio");

  // A round with a camera off gets stuck; leaving then cancels the session.
  await host.goto(`/room/${roomId}/lobby`);
  await expectInLobby(host);
  for (const page of everyone) {
    if (await page.locator('[data-slot="booth-leave"]').isVisible())
      await page.locator('[data-slot="booth-leave"]').click();
    await expectInLobby(page);
  }
  await readyUp(everyone);
  await host.locator('[data-slot="start-session"]').click();
  for (const page of everyone) await page.waitForURL(/\/booth$/);
  const toggle = binh.locator('[data-slot="camera-toggle"]').filter({ visible: true });
  await toggle.click();
  const stuck = host.locator('[data-slot="round-stuck"]');
  await expect(stuck).toBeVisible({ timeout: 40_000 });
  await shoot(host, size, "scr-stuck");
  await binh.evaluate(async (id) => {
    const headers = { "content-type": "application/json" };
    await fetch(`/api/rooms/${id}/leave`, { method: "POST", headers, body: "{}" });
  }, roomId);
  await expect(host.getByRole("heading", { name: t("booth.cancelled.title") })).toBeVisible({
    timeout: 20_000,
  });
  await shoot(host, size, "scr-cancelled");
}

for (const size of SIZES) {
  test.describe(size.name, () => {
    test.describe.configure({ timeout: 300_000 });
    test(`outside and lobby alone, ${size.name}`, async ({ browser }) => outside(browser, size));
    test(`together in the booth, ${size.name}`, async ({ browser }) => together(browser, size));
  });
}
