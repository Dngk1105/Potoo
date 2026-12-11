import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { expect, type Page, type TestInfo } from "@playwright/test";
import {
  expectBoothChanged,
  expectInLobby,
  gather,
  readyUp,
  startSession,
  test,
  type User,
} from "./helpers";
import { t } from "./vi";

// Needs NEXT_PUBLIC_WORKER_ENABLED=1 on the server, and the worker's Python environment:
//   E2E_WORKER_PYTHON  python.exe with services/effect-worker/requirements.txt installed
//   E2E_WORKER_KEYS    two keys from scripts/create-worker-key.mjs, separated by a comma
const PYTHON = process.env.E2E_WORKER_PYTHON;
const KEYS = process.env.E2E_WORKER_KEYS?.split(",") ?? [];
const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

const running = new Set<ChildProcess>();

/** Without warning, like pulling the plug: the worker says goodbye to nobody. */
function killWorker(worker: ChildProcess) {
  running.delete(worker);
  // On Windows the venv's python.exe only starts the real one, so the whole tree has to go.
  if (process.platform === "win32")
    spawnSync("C:\\Windows\\System32\\taskkill.exe", ["/F", "/T", "/PID", `${worker.pid}`]);
  else worker.kill("SIGKILL");
}

async function startWorker(machine: 0 | 1) {
  const worker = spawn(PYTHON!, ["-m", "potoo_worker.main"], {
    cwd: "services/effect-worker",
    env: { ...process.env, POTOO_URL: BASE_URL, WORKER_KEY: KEYS[machine], WORKER_CAPACITY: "2" },
    stdio: ["ignore", "ignore", "pipe"],
  });
  running.add(worker);
  let log = "";
  worker.stderr!.on("data", (chunk: Buffer) => (log += chunk.toString()));
  await expect.poll(() => log, { timeout: 30_000 }).toContain("capacity =");
  return worker;
}

const stage = (page: Page) => page.locator('[data-slot="group-stage"]').filter({ visible: true });
const pictures = (page: Page) => page.locator('[data-slot="worker-video"]');

/** The stage on this page is cut from the worker's picture, or no longer is. */
async function expectFromWorker(page: Page, on: boolean, timeout = 30_000) {
  await expect(stage(page)).toHaveAttribute("data-from-worker", on ? /[0-9a-f-]{36}/ : "", {
    timeout,
  });
}

async function switchProcessing(page: Page, on: boolean) {
  const button = page.getByRole("button", { name: t("studio.effects.serverProcessing.toggle") });
  await button.click();
  if (on)
    await page.getByRole("button", { name: t("studio.effects.serverProcessing.accept") }).click();
  await expect(button).toHaveAttribute("aria-pressed", String(on));
}

const leaveRoom = (page: Page, roomId: string) =>
  page.evaluate(async (id) => {
    const headers = { "content-type": "application/json" };
    await fetch(`/api/rooms/${id}/leave`, { method: "POST", headers, body: "{}" });
  }, roomId);

/** Everyone in one slot, in the lobby. */
async function gatherShared(browser: Parameters<typeof gather>[0], users: readonly User[]) {
  const group = await gather(browser, users, "2 ảnh");
  const { host, members } = group;
  await host.getByRole("button", { name: t("lobby.lobbyScreen.changeBooth") }).click();
  await host.locator('[data-slot="theme-option"]', { hasText: "Mùa đông" }).click();
  await host.getByRole("button", { name: t("lobby.boothSetup.modeSharedLabel") }).click();
  await host.getByRole("button", { name: t("lobby.boothSetup.done") }).click();
  await expectInLobby(host);
  for (const page of members) await expectBoothChanged(page);
  return group;
}

async function expectStrip(page: Page) {
  const result = page.locator('[data-slot="booth-result"]');
  await expect(result).toBeVisible({ timeout: 60_000 });
  await expect(result.locator('[data-slot="strip-shot"][href^="blob:"]')).toHaveCount(4, {
    timeout: 20_000,
  });
}

/** Seconds until it is true, looking often. */
async function secondsUntil(check: () => Promise<void>) {
  const start = Date.now();
  await check();
  return (Date.now() - start) / 1000;
}

test.beforeEach(async ({ request }, testInfo) => {
  testInfo.skip(!PYTHON || KEYS.length < 2, "no worker: E2E_WORKER_PYTHON, E2E_WORKER_KEYS");
  // 204 both when the flag is off and when there is no job, so the app's own flag is read below.
  const answer = await request.post("/api/worker/claim", {
    headers: { authorization: `Bearer ${KEYS[0]}` },
    data: { version: 1, capacity: 0, running: [] },
  });
  testInfo.skip(!answer.ok(), `the server refuses the worker: ${answer.status()}`);
});

test.afterEach(() => {
  for (const worker of running) killWorker(worker);
});

async function skipIfOff(page: Page, testInfo: TestInfo) {
  const button = page.locator('[data-slot="server-processing"]');
  testInfo.skip((await button.count()) === 0, "NEXT_PUBLIC_WORKER_ENABLED is off");
}

test("the other browser shows the worker's picture, in the lobby and in the booth", async ({
  browser,
}, testInfo) => {
  test.setTimeout(240_000);
  const { host, members, everyone } = await gatherShared(browser, ["an", "binh"]);
  await skipIfOff(host, testInfo);
  const binh = members[0]!;
  await expectFromWorker(binh, false);

  const worker = await startWorker(0);
  await switchProcessing(host, true);
  await expect(pictures(binh)).toHaveCount(1, { timeout: 30_000 });
  const size = () =>
    pictures(binh).evaluate((video) => {
      const { videoWidth, videoHeight } = video as HTMLVideoElement;
      return videoWidth / videoHeight;
    });
  await expect.poll(size, { timeout: 15_000 }).toBeCloseTo(640 / 720, 1);
  for (const page of everyone) await expectFromWorker(page, true);

  // Not one picture that stays: they keep coming.
  const frames = () =>
    pictures(binh).evaluate(
      (video) => (video as HTMLVideoElement).getVideoPlaybackQuality().totalVideoFrames,
    );
  const before = await frames();
  const seconds = await secondsUntil(() =>
    expect.poll(frames, { timeout: 15_000 }).toBeGreaterThan(before + 30),
  );
  testInfo.annotations.push({ type: "30 pictures took (s)", description: seconds.toFixed(1) });
  await expectFromWorker(binh, true, 1000);

  await startSession(everyone);
  await expectFromWorker(binh, true, 10_000);
  await expect(host.locator('[data-slot="countdown"]')).toBeVisible({ timeout: 15_000 });
  await expectFromWorker(binh, true, 1000);
  for (const page of everyone) await expectStrip(page);

  // The plug is pulled in the middle of the next session.
  for (const page of everyone) await page.locator('[data-slot="booth-leave"]').click();
  for (const page of everyone) await expectInLobby(page);
  await expectFromWorker(binh, true);
  await startSession(everyone);
  await expectFromWorker(binh, true, 10_000);
  killWorker(worker);
  const back = await secondsUntil(() => expectFromWorker(binh, false, 8000));
  testInfo.annotations.push({ type: "back to own cut (s)", description: back.toFixed(1) });
  for (const page of everyone) await expectStrip(page);
});

test("a machine dies: the other one takes its job", async ({ browser }, testInfo) => {
  test.setTimeout(300_000);
  const { host, members } = await gatherShared(browser, ["an", "binh"]);
  await skipIfOff(host, testInfo);
  const binh = members[0]!;
  let holder = await startWorker(0);
  await switchProcessing(host, true);
  await expectFromWorker(binh, true);

  const gaps: number[] = [];
  for (const machine of [1, 0, 1, 0] as const) {
    const spare = await startWorker(machine);
    await binh.waitForTimeout(3000); // the spare one is now waiting for work
    // Counted in the page: pictures come and go faster than Playwright can ask.
    await binh.evaluate(() => {
      const watch = { video: null as Element | null, frames: 0, last: performance.now(), gap: 0 };
      (globalThis as unknown as { watch: typeof watch }).watch = watch;
      setInterval(() => {
        const video = document.querySelector<HTMLVideoElement>('[data-slot="worker-video"]');
        const frames = video?.getVideoPlaybackQuality().totalVideoFrames ?? 0;
        if (!video || !frames || (video === watch.video && frames === watch.frames)) return;
        watch.gap = Math.max(watch.gap, performance.now() - watch.last);
        Object.assign(watch, { video, frames, last: performance.now() });
      }, 30);
    });
    await binh.waitForTimeout(500);
    const gap = () =>
      binh.evaluate(() => (globalThis as unknown as { watch: { gap: number } }).watch.gap / 1000);
    killWorker(holder);
    await expect.poll(gap, { timeout: 25_000 }).toBeGreaterThan(2);
    gaps.push(await gap());
    await expectFromWorker(binh, true, 10_000);
    holder = spare;
  }
  testInfo.annotations.push({
    type: "gap (s)",
    description: gaps.map((gap) => gap.toFixed(1)).join(", "),
  });
  for (const gap of gaps) expect(gap).toBeLessThan(10);
});

test("off, kicked, gone: the worker goes too, and it never counts as a person", async ({
  browser,
}, testInfo) => {
  test.setTimeout(300_000);
  const { roomId, host, members, everyone } = await gatherShared(browser, [
    "an",
    "binh",
    "chi",
    "duy",
  ]);
  await skipIfOff(host, testInfo);
  const [binh, chi, duy] = members as [Page, Page, Page];
  await startWorker(0);
  const gone = async (what: string) => {
    const seconds = await secondsUntil(() =>
      expect(pictures(duy)).toHaveCount(0, { timeout: 10_000 }),
    );
    testInfo.annotations.push({ type: `${what} (s)`, description: seconds.toFixed(1) });
  };

  await switchProcessing(host, true);
  await expect(pictures(duy)).toHaveCount(1, { timeout: 30_000 });
  for (const page of everyone) {
    await expect(
      page.locator('[data-slot="participant-tile"]').filter({ visible: true }),
    ).toHaveCount(4);
    await expect(
      page.getByRole("button", { name: t("lobby.peopleDialog.count", { count: 4 }) }),
    ).toBeVisible();
  }
  await readyUp(everyone);
  await host.locator('[data-slot="start-session"]').click();
  for (const page of everyone) await page.waitForURL(/\/booth$/);
  for (const page of everyone)
    await expect(page.locator('[data-slot="booth-result"]')).toBeVisible({ timeout: 60_000 });
  for (const page of everyone) await page.locator('[data-slot="booth-leave"]').click();
  for (const page of everyone) await expectInLobby(page);

  await switchProcessing(host, false);
  await gone("switched off");

  await switchProcessing(binh, true);
  await expect(pictures(duy)).toHaveCount(1, { timeout: 30_000 });
  await host.getByRole("button", { name: t("lobby.peopleDialog.count", { count: 4 }) }).click();
  const person = host.locator('[data-slot="person"]', { hasText: "Binh" });
  await person.getByRole("button", { name: t("lobby.person.commandKick") }).click();
  await person.getByRole("button", { name: t("lobby.person.confirm") }).click();
  await gone("kicked");
  await host.keyboard.press("Escape");

  await switchProcessing(chi, true);
  await expect(pictures(duy)).toHaveCount(1, { timeout: 30_000 });
  await leaveRoom(chi, roomId);
  await gone("left");

  await switchProcessing(host, true);
  await expect(pictures(duy)).toHaveCount(1, { timeout: 30_000 });
  await host.locator('[data-slot="leave-room"]').click();
  // The button also names the new host; the words before the name are enough here.
  const handOverStart = t("room.hostChoices.handOver", { name: "@" }).split("@")[0];
  await host.getByRole("button", { name: new RegExp(`^${handOverStart}`) }).click();
  await gone("host left");
  await expect(
    duy.getByRole("button", { name: t("lobby.peopleDialog.count", { count: 1 }) }),
  ).toBeVisible();
  await expect(duy.getByRole("button", { name: t("lobby.lobbyScreen.changeBooth") })).toBeVisible();
});
