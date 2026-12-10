import { expect } from "@playwright/test";
import { chooseFrame, expectBoothChanged, gather, readyButton, readyUp, test } from "./helpers";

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
    await expect(strip).toContainText("Round 2");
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
  const dialog = host.getByRole("dialog", { name: "Chưa đủ người READY" });
  await expect(dialog.locator('[data-slot="not-ready"]')).toHaveCount(3);
  await dialog.locator('[data-slot="not-ready"]').first().getByRole("button").click();
  await expect(binh!.getByText("Host nhắc bạn bấm READY")).toBeVisible();
  await host.keyboard.press("Escape");

  // A new frame voids everybody's READY.
  await readyUp(members);
  await host.getByRole("button", { name: "Đổi booth" }).click();
  await chooseFrame(host, "4 ảnh");
  for (const page of members) await expectBoothChanged(page);
  for (const page of everyone)
    await expect(readyButton(page)).toHaveAttribute("aria-pressed", "false");

  // Three people cannot fill eight slots.
  await host.getByRole("button", { name: "Đổi booth" }).click();
  await chooseFrame(host, "8 ảnh");
  await duy!.evaluate(async (id) => {
    const headers = { "content-type": "application/json" };
    await fetch(`/api/rooms/${id}/leave`, { method: "POST", headers, body: "{}" });
  }, roomId);
  await expect(host.locator('[data-slot="frame-mismatch"]')).toContainText(
    "Frame 8 slot không chia đều cho 3 người",
  );
  await expect(host.locator('[data-slot="start-session"]')).toBeDisabled();

  // Only the host gets a button for a frame that fits three people.
  await expect(binh!.locator('[data-slot="frame-mismatch"]')).toBeVisible();
  await expect(binh!.locator('[data-slot="suggest-frame"]')).toHaveCount(0);
  await host.locator('[data-slot="suggest-frame"]').click();
  await expect(host.locator('[data-slot="frame-mismatch"]')).toHaveCount(0);
  await expect(host.locator('[data-slot="draft-strip"] [data-slot="strip-slot"]')).toHaveCount(6);
  await expect(duy!.getByRole("heading", { name: "Bạn không còn trong room" })).toBeVisible();

  // Kick from the list of people.
  await host.getByRole("button", { name: "3 người" }).click();
  const person = host.locator('[data-slot="person"]', { hasText: "Binh" });
  await person.getByRole("button", { name: "Cho ra khỏi room" }).click();
  await person.getByRole("button", { name: "Đồng ý" }).click();
  await expect(host.locator('[data-slot="person"]')).toHaveCount(2);
  await expect(binh!.getByRole("heading", { name: "Bạn không còn trong room" })).toBeVisible();
});
