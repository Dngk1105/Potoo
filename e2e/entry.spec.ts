import { expect } from "@playwright/test";
import {
  chooseFrame,
  createRoom,
  dismissIntro,
  expectBoothChanged,
  enterFromPrejoin,
  expectInLobby,
  newPage,
  pickUser,
  readPin,
  signInAs,
  test,
} from "./helpers";
import { t } from "./vi";

test("an invite link opened while signed out leads into that room", async ({ browser }) => {
  const an = await signInAs(browser, "an");
  const roomId = await createRoom(an, { name: "Tiệc An" });
  await enterFromPrejoin(an, "An chủ tiệc");
  await chooseFrame(an, "4 ảnh");

  const binh = await newPage(browser);
  await binh.goto(`/room/${roomId}`);
  await binh.waitForURL((url) => url.pathname === "/login");
  await pickUser(binh, "binh");
  await binh.waitForURL((url) => url.pathname === `/room/${roomId}`);
  await expect(binh.getByText("Tiệc An")).toBeVisible();
  await expect(
    binh.getByText(t("room.prejoinForm.hostLine", { name: "An chủ tiệc" }).trim()),
  ).toBeVisible();
  await enterFromPrejoin(binh, "Bình");
  await expectInLobby(binh);
  expect(binh.url()).toContain(roomId);

  // Everyone is told, and the name chosen in prejoin is the one shown.
  await expect(an.getByText(t("room.roomProvider.arrived", { names: "Bình" }))).toBeVisible();
  await dismissIntro(binh);
  // The camera tested in prejoin is on.
  await expect(an.locator('[data-slot="participant-tile"] video')).toHaveCount(2);

  // The host changes the booth: the member sees the introduction again and loses READY.
  await binh.locator('[data-slot="ready-toggle"]').click();
  const status = an
    .locator('[data-slot="participant-tile"]', { hasText: "Bình" })
    .locator('[data-slot="participant-status"]');
  await expect(status).toHaveText(t("room.participantTile.ready"));
  await an.getByRole("button", { name: t("lobby.lobbyScreen.changeBooth") }).click();
  await chooseFrame(an, "6 ảnh");
  await expectBoothChanged(binh);
  await expect(status).toHaveText(t("room.participantTile.placeLobby"));

  // F5 stays in the room with the camera on.
  await binh.reload();
  await expectInLobby(binh);
  await expect(an.locator('[data-slot="participant-tile"] video')).toHaveCount(2);
});

test("a room with approval lets nobody in by themselves", async ({ browser }) => {
  const an = await signInAs(browser, "an");
  const roomId = await createRoom(an, { approve: true });
  await enterFromPrejoin(an);
  await chooseFrame(an, "2 ảnh");
  const pin = await readPin(an);

  const chi = await signInAs(browser, "chi");
  await chi.getByLabel(t("room.findRoom.label")).fill(pin);
  await chi.locator('[data-slot="find-room"]').click();
  await chi.waitForURL(`**/room/${roomId}`);
  await enterFromPrejoin(chi, "Chi xin vào");
  await expect(chi.getByRole("heading", { name: t("room.waitingForHost.title") })).toBeVisible();

  // Not just hidden: the server gives no call token, and the lobby sends back to the door.
  const tokenStatus = await chi.evaluate(async (id) => {
    const headers = { "content-type": "application/json" };
    const url = `/api/rooms/${id}/livekit-token`;
    return (await fetch(url, { method: "POST", headers, body: "{}" })).status;
  }, roomId);
  expect(tokenStatus).toBe(403);

  const requests = an.locator('[data-slot="join-requests"]');
  await expect(requests).toContainText("Chi xin vào");
  await requests.getByRole("button", { name: t("room.joinRequests.decline") }).click();
  await expect(chi.getByText(t("room.waitingForHost.notAdmitted"))).toBeVisible({
    timeout: 10_000,
  });

  await enterFromPrejoin(chi);
  await expect(requests).toContainText("Chi xin vào", { timeout: 10_000 });
  await requests.getByRole("button", { name: t("room.joinRequests.admit") }).click();
  await expectInLobby(chi);
  await expect(requests).toHaveCount(0);

  const duy = await signInAs(browser, "duy");
  await duy.goto(`/room/${roomId}/lobby`);
  await duy.waitForURL((url) => url.pathname === `/room/${roomId}`);
  await duy.goto("/room");
  await duy.getByLabel(t("room.findRoom.label")).fill("abc");
  await duy.locator('[data-slot="find-room"]').click();
  await expect(duy.getByRole("alert").filter({ hasText: "Mã PIN" })).toBeVisible();
});
