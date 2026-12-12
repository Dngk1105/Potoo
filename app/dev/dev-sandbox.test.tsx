import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, test, vi } from "vitest";
import { renderWithIntl } from "@/core/i18n/test-utils";
import { ThemeProvider, ToastProvider } from "@/core/ui";

const mockNotFound = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
);
const mockConnection = vi.hoisted(() => vi.fn(async () => undefined));

vi.mock("next/navigation", () => ({
  notFound: mockNotFound,
  usePathname: () => "/dev/ui",
}));

vi.mock("next/server", () => ({
  connection: mockConnection,
}));

import DevLayout from "./layout";
import DevIndexPage from "./page";
import DevModulePage from "./[module]/page";
import { CanvasSandbox } from "./_components/canvas-sandbox";
import { FilterSandbox } from "./_components/filter-sandbox";
import { UiSandbox } from "./_components/ui-sandbox";
import { assertDevSandboxEnabled, isDevSandboxEnabled } from "./_lib/dev-guard";
import { DEV_MODULE_CATALOG, isDevModuleId } from "./_lib/dev-modules";

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

describe("dev sandbox environment guard", () => {
  test("hides /dev/* strictly on Vercel production regardless of other flags", () => {
    expect(isDevSandboxEnabled({ NODE_ENV: "production", VERCEL_ENV: "production" })).toBe(false);
    expect(
      isDevSandboxEnabled({
        NODE_ENV: "development",
        VERCEL_ENV: "production",
        ALLOW_DEV_SANDBOX: "1",
      }),
    ).toBe(false);

    expect(() =>
      assertDevSandboxEnabled({ NODE_ENV: "production", VERCEL_ENV: "production" }),
    ).toThrow("NEXT_NOT_FOUND");
    expect(mockNotFound).toHaveBeenCalledOnce();
  });

  test("allows /dev/* on localhost development, test, and Vercel preview", () => {
    expect(isDevSandboxEnabled({ NODE_ENV: "development" })).toBe(true);
    expect(isDevSandboxEnabled({ NODE_ENV: "test" })).toBe(true);
    expect(isDevSandboxEnabled({ NODE_ENV: "production", VERCEL_ENV: "preview" })).toBe(true);
    expect(isDevSandboxEnabled({ NODE_ENV: "production", VERCEL_ENV: "development" })).toBe(true);
    expect(() =>
      assertDevSandboxEnabled({ NODE_ENV: "production", VERCEL_ENV: "preview" }),
    ).not.toThrow();
    expect(mockNotFound).not.toHaveBeenCalled();
  });

  test("hides /dev/* under non-Vercel production unless ALLOW_DEV_SANDBOX=1 is set", () => {
    expect(isDevSandboxEnabled({ NODE_ENV: "production" })).toBe(false);
    expect(isDevSandboxEnabled({ NODE_ENV: "production", ALLOW_DEV_SANDBOX: "1" })).toBe(true);
  });

  test("DevLayout invokes notFound() when VERCEL_ENV is production", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("NODE_ENV", "production");

    await expect(
      DevLayout({ children: <div>sandbox</div>, params: Promise.resolve({}) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mockConnection).toHaveBeenCalledOnce();
    expect(mockNotFound).toHaveBeenCalledOnce();
  });

  test("DevLayout renders children on preview environment", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("NODE_ENV", "production");

    const element = await DevLayout({
      children: <div data-slot="probe-child">ok</div>,
      params: Promise.resolve({}),
    });
    const html = renderWithIntl(<ThemeProvider>{element}</ThemeProvider>);
    expect(html).toContain('data-slot="dev-sandbox-nav"');
    expect(html).toContain('data-slot="probe-child"');
    expect(mockNotFound).not.toHaveBeenCalled();
  });
});

describe("dev module routing and index page", () => {
  test("validates supported module ids and rejects unknown routes via notFound()", async () => {
    expect(DEV_MODULE_CATALOG.map((item) => item.id)).toEqual(["ui", "canvas", "filter", "vision"]);
    expect(isDevModuleId("ui")).toBe(true);
    expect(isDevModuleId("room")).toBe(false);
    expect(isDevModuleId("canvas")).toBe(true);
    expect(isDevModuleId("filter")).toBe(true);
    expect(isDevModuleId("unknown")).toBe(false);

    await expect(
      DevModulePage({
        params: Promise.resolve({ module: "unknown" }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mockNotFound).toHaveBeenCalledOnce();
  });

  test("renders /dev index page with links to all 3 sandboxes and no hardcoded hex colors", () => {
    const html = renderToStaticMarkup(<DevIndexPage />);
    expect(html).toContain('data-slot="dev-index-page"');
    expect(html).toContain('href="/dev/ui"');
    expect(html).toContain('href="/dev/canvas"');
    expect(html).toContain('href="/dev/filter"');
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});

describe("sandbox component rendering and design system compliance", () => {
  test("renders /dev/ui with all core/ui primitives and zero hardcoded hex colors", () => {
    const html = renderWithIntl(
      <ThemeProvider>
        <ToastProvider>
          <UiSandbox />
        </ToastProvider>
      </ThemeProvider>,
    );

    expect(html).toContain('data-slot="dev-ui-sandbox"');
    expect(html).toContain('data-variant="pill"');
    expect(html).toContain('data-variant="photoFrame"');
    expect(html).toContain('data-slot="ui-open-dialog"');
    expect(html).toContain('data-slot="ui-open-dropdown"');
    expect(html).toContain('data-slot="ui-toast-default"');
    expect(html).toContain('data-slot="ui-toast-accent"');
    expect(html).toContain('data-slot="ui-toast-destructive"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('data-slot="folder-tabs"');
    expect(html).toContain('data-slot="step-bar"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('data-slot="empty-state"');
    expect(html).toContain('data-slot="offline-banner"');
    expect(html).toContain('data-slot="camera-permission-guide"');
    expect(html).toContain('data-slot="ui-camera-reason-denied"');
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  test("renders /dev/canvas and /dev/filter placeholders cleanly with zero hardcoded hex colors", () => {
    const canvasHtml = renderToStaticMarkup(<CanvasSandbox />);
    expect(canvasHtml).toContain('data-slot="dev-canvas-sandbox"');
    expect(canvasHtml).toContain("Strip dọc 4 shot");
    expect(canvasHtml).toContain('data-variant="photoFrame"');
    expect(canvasHtml).not.toMatch(/#[0-9a-fA-F]{3,8}/);

    const filterHtml = renderToStaticMarkup(
      <ToastProvider>
        <FilterSandbox />
      </ToastProvider>,
    );
    expect(filterHtml).toContain('data-slot="dev-filter-sandbox"');
    expect(filterHtml).toContain("Ice Editorial");
    expect(filterHtml).toContain("EffectParams Snapshot");
    expect(filterHtml).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});
