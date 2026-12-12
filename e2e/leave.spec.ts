import { expect, type Page } from "@playwright/test";
import { expectInLobby, gather, test } from "./helpers";
import { t } from "./vi";

// The app appends this after the name on the viewer's own tile; trimmed to match the text in the DOM.
const youLabel = t("room.participantTile.you").trim();

const hostTile = (page: Page) =>
  page
    .locator('[data-slot="participant-tile"]')
    .filter({ visible: true })
    .filter({ has: page.getByText(t("room.participantTile.host"), { exact: true }) });

test("a reload keeps the host; closing the tab hands the room over after 20 seconds", async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const { host, members } = await gather(browser, ["an", "binh", "chi"], "6 ảnh");
  const [binh, chi] = members as [Page, Page];

  await host.reload();
  await expectInLobby(host);
  // Longer than the grace period.
  await host.waitForTimeout(25_000);
  await expect(hostTile(host)).toContainText(youLabel);
  await expect(
    host.getByRole("button", { name: t("lobby.lobbyScreen.changeBooth") }),
  ).toBeVisible();

  await host.context().close();
  await expect(hostTile(binh)).not.toContainText(youLabel);
  await expect(hostTile(binh)).toContainText(youLabel, { timeout: 35_000 });
  await expect(
    binh.getByRole("button", { name: t("lobby.peopleDialog.count", { count: 2 }) }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(hostTile(chi)).toContainText("Binh");
});

test("leaving by the button: hand over, then close the room", async ({ browser }) => {
  test.setTimeout(120_000);
  const { host, members } = await gather(browser, ["an", "binh"], "2 ảnh");
  const binh = members[0]!;

  await host.locator('[data-slot="leave-room"]').click();
  // The button also carries a role suffix after the name, so match up to the name only.
  const handOver = t("room.hostChoices.handOver", { name: "@" }).split("@")[0] + "Binh";
  await host.getByRole("button", { name: new RegExp(`^${handOver}`) }).click();
  await host.waitForURL(/\/room$/);
  await expect(hostTile(binh)).toContainText(youLabel);
  await expect(
    binh.getByRole("button", { name: t("lobby.peopleDialog.count", { count: 1 }) }),
  ).toBeVisible();

  await binh.locator('[data-slot="leave-room"]').click();
  await binh.locator('[data-slot="close-room"]').click();
  await binh.waitForURL(/\/room$/);
});

test("the same account on a second device takes over from the first", async ({ browser }) => {
  test.setTimeout(120_000);
  const { roomId, host } = await gather(browser, ["an"], "2 ảnh");
  const state = await host.context().storageState();
  const context = await browser.newContext({
    storageState: state,
    permissions: ["camera", "microphone"],
  });
  const second = await context.newPage();
  await second.goto(`/room/${roomId}/lobby`);
  await expectInLobby(second);
  await expect(host.getByRole("heading", { name: t("room.callGate.replacedTitle") })).toBeVisible();
  // It does not fight back.
  await second.waitForTimeout(8000);
  await expectInLobby(second);
  await host.getByRole("button", { name: t("room.callGate.replacedAction") }).click();
  await expectInLobby(host);
});
