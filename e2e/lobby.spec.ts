import { expect } from "@playwright/test";
import { chooseFrame, expectBoothChanged, gather, readyButton, readyUp, test } from "./helpers";
import { t } from "./vi";

test("four people get ready, the host changes the frame, one leaves", async ({ browser }) => {
  test.setTimeout(180_000);
  const { roomId, host, members, everyone } = await gather(
    browser,
    ["an", "binh", "chi", "duy"],
    "8 ảnh",
  );
  const [binh, , duy] = members;

  // Everyone sees who goes where.
  for (const page of everyone) {
    const strip = page.locator('[data-slot="draft-strip"]');
    await expect(strip.locator('[data-slot="strip-slot"]')).toHaveCount(8);
    await expect(strip).toContainText(t("lobby.draftStrip.round", { round: 2 }));
  }

  // The host swaps the first two slots; the member sees it.
  const slots = (page: typeof host) => page.locator('[data-slot="strip-slot"]');
  const first = await slots(binh!).nth(0).textContent();
  const second = await slots(binh!).nth(1).textContent();
  await slots(host).nth(0).click();
  await slots(host).nth(1).click();
  await expect(slots(binh!).nth(0)).toHaveText(second!);
  await expect(slots(binh!).nth(1)).toHaveText(first!);

  // Starting too early names who is missing, and the host can remind them.
  await readyUp([host]);
  await host.locator('[data-slot="start-session"]').click();
  const dialog = host.getByRole("dialog", { name: t("lobby.startDialog.waitingTitle") });
  await expect(dialog.locator('[data-slot="not-ready"]')).toHaveCount(3);
  await dialog.locator('[data-slot="not-ready"]').first().getByRole("button").click();
  await expect(binh!.getByText(t("room.roomProvider.nudgeTitle"))).toBeVisible();
  await host.keyboard.press("Escape");

  // A new frame voids everybody's READY.
  await readyUp(members);
  await host.getByRole("button", { name: t("lobby.lobbyScreen.changeBooth") }).click();
  await chooseFrame(host, "4 ảnh");
  for (const page of members) await expectBoothChanged(page);
  for (const page of everyone)
    await expect(readyButton(page)).toHaveAttribute("aria-pressed", "false");

  // Three people cannot fill eight slots.
  await host.getByRole("button", { name: t("lobby.lobbyScreen.changeBooth") }).click();
  await chooseFrame(host, "8 ảnh");
  await duy!.evaluate(async (id) => {
    const headers = { "content-type": "application/json" };
    await fetch(`/api/rooms/${id}/leave`, { method: "POST", headers, body: "{}" });
  }, roomId);
  await expect(host.locator('[data-slot="frame-mismatch"]')).toContainText(
    t("lobby.frameMismatch.text", { slots: 8, people: 3 }),
  );
  await expect(host.locator('[data-slot="start-session"]')).toBeDisabled();

  // Only the host gets a button for a frame that fits three people.
  await expect(binh!.locator('[data-slot="frame-mismatch"]')).toBeVisible();
  await expect(binh!.locator('[data-slot="suggest-frame"]')).toHaveCount(0);
  await host.locator('[data-slot="suggest-frame"]').click();
  await expect(host.locator('[data-slot="frame-mismatch"]')).toHaveCount(0);
  await expect(host.locator('[data-slot="draft-strip"] [data-slot="strip-slot"]')).toHaveCount(6);
  await expect(duy!.getByRole("heading", { name: t("room.callGate.leftTitle") })).toBeVisible();

  // Kick from the list of people.
  await host.getByRole("button", { name: t("lobby.peopleDialog.count", { count: 3 }) }).click();
  const person = host.locator('[data-slot="person"]', { hasText: "Binh" });
  await person.getByRole("button", { name: t("lobby.person.commandKick") }).click();
  await person.getByRole("button", { name: t("lobby.person.confirm") }).click();
  await expect(host.locator('[data-slot="person"]')).toHaveCount(2);
  await expect(binh!.getByRole("heading", { name: t("room.callGate.leftTitle") })).toBeVisible();
});
