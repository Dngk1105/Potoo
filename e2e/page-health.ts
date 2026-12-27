import AxeBuilder from "@axe-core/playwright";
import { expect, type BrowserContext, type Page } from "@playwright/test";

/**
 * Not errors of ours. The browser logs the first two by itself when a request fails: tests cut the
 * network on purpose, and what the page then shows is theirs to check. MediaPipe logs the last one
 * as an error.
 */
const NOISE = [
  /^Failed to load resource/,
  /^WebSocket connection to /,
  /^INFO: Created TensorFlow Lite/,
];

/** It joins texts that stand apart ("An" and "Round 1" become "AnRound 1"), so it is often wrong. */
const DISABLED_RULES = ["label-content-name-mismatch"];

/** Adds to `problems` what goes wrong in any page of the context, for as long as it lives. */
export function watchErrors(context: BrowserContext, problems: string[]) {
  context.on("console", (message) => {
    const text = message.text();
    if (message.type() !== "error" || NOISE.some((noise) => noise.test(text))) return;
    problems.push(`console.error on ${message.page()?.url() ?? "?"}: ${text}`);
  });
  context.on("weberror", (event) => {
    problems.push(`Uncaught on ${event.page()?.url() ?? "?"}: ${event.error().message}`);
  });
}

/** What axe finds wrong in the page as it is now: WCAG A and AA, such as a button in a button. */
async function accessibilityProblems(page: Page): Promise<string[]> {
  // A button halfway between two colours is hard to read for a moment; that is not a finding.
  const noTransitions = await page.addStyleTag({
    content: "*, *::before, *::after { transition: none !important; }",
  });
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .disableRules(DISABLED_RULES)
    .analyze();
  await noTransitions.evaluate((style) => style.parentNode?.removeChild(style));
  return violations.flatMap(({ id, help, nodes }) =>
    nodes.map(
      ({ html, failureSummary }) =>
        `${id} on ${page.url()}: ${help}\n  ${html.slice(0, 200)}\n  ${failureSummary}`,
    ),
  );
}

/** For a state that the end of the test does not show: loading, empty, failed, a dialog. */
export async function expectAccessible(page: Page) {
  expect(await accessibilityProblems(page)).toEqual([]);
}

/** The pages still open when the test ends. */
export async function problemsOfOpenPages(contexts: readonly BrowserContext[]) {
  const pages = contexts
    .flatMap((context) => context.pages())
    .filter((page) => page.url().startsWith("http"));
  return (await Promise.all(pages.map(accessibilityProblems))).flat();
}
