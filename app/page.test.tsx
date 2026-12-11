import * as React from "react";
import { describe, expect, test } from "vitest";
import { renderWithIntl, tr } from "@/core/i18n/test-utils";
import HomePage from "./page";

describe("app/page.tsx (Minimal Monochrome HomePage)", () => {
  test("renders intro copy, 3-step summary, and exactly one CTA link to /room/new without ArchiveLobbyHub", () => {
    const html = renderWithIntl(<HomePage />);

    expect(html).toContain('data-slot="home-page"');
    expect(html).not.toContain('data-slot="archive-lobby-hub"');
    expect(html).toContain(tr("shell.home.heroTitle"));
    // The full step text contains the "max 4 people" rule.
    expect(html).toContain(tr("shell.home.step1Text"));
    expect(html).toContain(tr("shell.home.enterRoom"));
    expect(html).toContain(tr("shell.home.step1Title"));
    expect(html).toContain(tr("shell.home.step3Text"));
    expect(html).toContain('data-slot="home-enter-room-cta"');
    expect(html).toContain('href="/room/new"');

    // Enforce exactly one anchor / CTA link on the intro homepage.
    const anchorMatches = html.match(/<a\b/g) ?? [];
    expect(anchorMatches).toHaveLength(1);

    // Design system compliance: >= 44px touch target (lg = min-h-12), font-display, zero hardcoded hex colors.
    expect(html).toContain("min-h-12");
    expect(html).toContain("font-display");
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});
