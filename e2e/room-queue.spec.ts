import { expect } from "@playwright/test";
import { signInAs, test } from "./helpers";
import { t } from "./vi";

// The line itself is tested in tests/rls/f1-room-queue.sql; here the server's answers are made up.
test("in line for a room, then in the room", async ({ browser }) => {
  const page = await signInAs(browser, "an");
  let asked = 0;
  await page.route("**/api/rooms", (route) => {
    asked += 1;
    if (asked > 2) return route.continue();
    return route.fulfill({ status: 202, json: { position: 3 - asked } });
  });
  await page.locator('[data-slot="create-room"]').click();
  const queue = page.locator('[data-slot="room-queue"]');
  await expect(queue).toContainText(t("room.roomQueue.position", { position: 2 }));
  await expect(queue).toContainText(t("room.roomQueue.position", { position: 1 }), {
    timeout: 10_000,
  });
  await page.waitForURL(/\/room\/[0-9a-f-]{36}$/, { timeout: 15_000 });
});
