import { expect } from "@playwright/test";
import { gather, startSession, test } from "./helpers";
import { t } from "./vi";

test("a filter and an accessory chosen in the lobby reach everyone and the strip", async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const { host, members, everyone } = await gather(browser, ["an", "binh"], "2 ảnh");
  const binh = members[0]!;
  const picker = host.locator('[data-slot="look-picker"]').filter({ visible: true });
  await picker.getByRole("button", { name: t("studio.catalog.filters.bw") }).click();
  await picker.getByRole("button", { name: t("studio.catalog.accessories.glasses") }).click();

  const filtered = '[data-slot="live-look"][data-filter="bw"]';
  await expect(binh.locator(filtered).filter({ visible: true })).toHaveCount(1);
  // The booth does not offer them any more, but keeps them.
  await startSession(everyone);
  await expect(binh.locator(filtered).filter({ visible: true })).toHaveCount(1);

  for (const page of everyone) {
    const shots = page.locator('[data-slot="booth-result"] [data-slot="strip-shot"]');
    await expect(shots).toHaveCount(2, { timeout: 60_000 });
    const styles = await shots.evaluateAll((all) =>
      all.map((shot) => (shot as SVGElement).style.filter),
    );
    expect(styles.filter((style) => style.includes("grayscale"))).toHaveLength(1);
  }
});
