import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import HomePage from "./page";

describe("app/page.tsx (Minimal Monochrome HomePage)", () => {
  test("renders intro copy, 3-step summary, and exactly one CTA link to /room/new without ArchiveLobbyHub", () => {
    const html = renderToStaticMarkup(<HomePage />);

    expect(html).toContain('data-slot="home-page"');
    expect(html).not.toContain('data-slot="archive-lobby-hub"');
    expect(html).toContain("Phô tô bút");
    expect(html).toContain("Tối đa 4 người");
    expect(html).toContain("Vào lobby");
    expect(html).toContain("Chọn khung");
    expect(html).toContain("Chỉnh ảnh riêng");
    expect(html).toContain('data-slot="home-enter-room-cta"');
    expect(html).toContain('href="/room/new"');

    // Enforce exactly one anchor / CTA link on the intro homepage.
    const anchorMatches = html.match(/<a\b/g) ?? [];
    expect(anchorMatches).toHaveLength(1);

    // Design system compliance: >= 44px touch target (lg = min-h-12), Montserrat font-display, zero hardcoded hex colors.
    expect(html).toContain("min-h-12");
    expect(html).toContain("font-display");
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});
