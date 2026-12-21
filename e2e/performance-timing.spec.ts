import { expect, type Page, type Response } from "@playwright/test";
import { gather, readyUp, test } from "./helpers";
import { t } from "./vi";

type Observation = {
  operation: string;
  outcome: string;
  status: number;
  payload: Record<string, unknown>;
};

function observeMeasurements(page: Page, observations: Observation[]) {
  page.on("response", (response: Response) => {
    if (new URL(response.url()).pathname !== "/api/performance/request") return;
    const request = response.request();
    if (request.method() !== "POST") return;
    let payload: unknown;
    try {
      payload = request.postDataJSON();
    } catch {
      return;
    }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) return;
    if (!("operation" in payload) || !("outcome" in payload)) return;
    if (typeof payload.operation !== "string" || typeof payload.outcome !== "string") return;
    observations.push({
      operation: payload.operation,
      outcome: payload.outcome,
      status: response.status(),
      payload: payload as Record<string, unknown>,
    });
  });
}

function validDuration(value: unknown): boolean {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 3_600_000;
}

test("records round, direct upload and shot record timings", async ({ browser }) => {
  test.setTimeout(180_000);
  const { everyone } = await gather(browser, ["an", "binh"], "2 ảnh");
  const observations: Observation[] = [];
  for (const page of everyone) observeMeasurements(page, observations);
  await readyUp(everyone);
  await expect(
    everyone[0]!.getByRole("status").filter({ hasText: t("lobby.readyStatus.allReadyHost") }),
  ).toBeVisible({ timeout: 20_000 });
  await everyone[0]!.locator('[data-slot="start-session"]').click();
  for (const page of everyone) await page.waitForURL(/\/booth$/);
  for (const page of everyone) {
    await expect(page.locator('[data-slot="booth-result"]')).toBeVisible({ timeout: 60_000 });
  }

  for (const operation of ["round_start", "shot_upload", "shot_record"]) {
    await expect
      .poll(
        () =>
          observations.some(
            (item) => item.operation === operation && item.outcome === "ok" && item.status === 204,
          ),
        { timeout: 20_000 },
      )
      .toBe(true);
  }
  const recorded = observations.filter((item) =>
    ["round_start", "shot_upload", "shot_record"].includes(item.operation),
  );
  const allowed = new Set([
    "operation",
    "outcome",
    "clientTotalMs",
    "serverTotalMs",
    "databaseRoundtripMs",
    "storageRoundtripMs",
    "authMs",
    "livekitRoundtripMs",
  ]);
  for (const item of recorded) {
    expect(Object.keys(item.payload).every((key) => allowed.has(key))).toBe(true);
    expect(validDuration(item.payload.clientTotalMs)).toBe(true);
  }
  for (const operation of ["round_start", "shot_record"]) {
    expect(
      recorded.some(
        (item) =>
          item.operation === operation &&
          item.status === 204 &&
          validDuration(item.payload.serverTotalMs) &&
          validDuration(item.payload.databaseRoundtripMs),
      ),
    ).toBe(true);
  }
  expect(
    recorded.some(
      (item) =>
        item.operation === "shot_record" &&
        item.status === 204 &&
        validDuration(item.payload.storageRoundtripMs),
    ),
  ).toBe(true);
  expect(
    recorded
      .filter((item) => item.operation === "shot_upload")
      .every(
        (item) => !("serverTotalMs" in item.payload) && !("storageRoundtripMs" in item.payload),
      ),
  ).toBe(true);
});
