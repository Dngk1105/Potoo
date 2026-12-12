import { existsSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { chooseFrame, createRoom, enterFromPrejoin, signInAs } from "../../e2e/helpers";

// SCREENS_OUT: folder for this run, e.g. a "before" and an "after" folder to compare.
// SCREENS_PATHS: extra pages to capture, comma separated (e.g. "/gallery,/studio").
const OUT = process.env.SCREENS_OUT ?? path.join(tmpdir(), "photobooth-screens");
const EXTRA = (process.env.SCREENS_PATHS ?? "").split(",").filter(Boolean);
const FRAME = process.env.SCREENS_FRAME ?? "";

async function shoot(page: Page, project: string, name: string) {
  const dir = path.join(OUT, project);
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  expect(existsSync(file), file).toBe(true);
}

test("main flow: room, prejoin, lobby", async ({ browser }, info) => {
  const page = await signInAs(browser, "an", "/room", {
    viewport: info.project.use.viewport,
    hasTouch: info.project.use.hasTouch,
  });
  await shoot(page, info.project.name, "1-room");
  await createRoom(page);
  await expect(page.locator('[data-slot="preview-video"]')).toBeVisible({ timeout: 20_000 });
  await shoot(page, info.project.name, "2-prejoin");
  await enterFromPrejoin(page);
  if (FRAME) await chooseFrame(page, FRAME);
  await page.waitForURL(/\/lobby$/);
  await shoot(page, info.project.name, "3-lobby");
});

// Only defined when pages were asked for, so a plain run captures the main flow alone.
const extraPages = EXTRA.length > 0 ? test : null;
extraPages?.("extra pages", async ({ browser }, info) => {
  const page = await signInAs(browser, "an", "/room", {
    viewport: info.project.use.viewport,
    hasTouch: info.project.use.hasTouch,
  });
  for (const target of EXTRA) {
    await page.goto(target);
    await page.waitForLoadState("networkidle");
    await shoot(page, info.project.name, target.replaceAll("/", "_") || "home");
  }
});
