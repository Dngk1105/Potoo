import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
  AppShell,
  applyThemeToDocument,
  DEFAULT_APP_SHELL_NAV_ITEMS,
  getUserInitials,
  isNavHrefActive,
  readStoredTheme,
  setTheme,
  THEME_INIT_SCRIPT,
  THEME_STORAGE_KEY,
  ThemeProvider,
  ThemeToggle,
  toggleTheme,
} from "./index";

afterEach(() => {
  setTheme("light", { persist: false });
  vi.unstubAllGlobals();
});

describe("Theme utilities and ThemeToggle", () => {
  test("THEME_INIT_SCRIPT references storage key and dark class", () => {
    expect(THEME_INIT_SCRIPT).toContain(THEME_STORAGE_KEY);
    expect(THEME_INIT_SCRIPT).toContain('classList.toggle("dark"');
  });

  test("readStoredTheme validates stored values and handles errors", () => {
    expect(readStoredTheme({ getItem: () => "dark" })).toBe("dark");
    expect(readStoredTheme({ getItem: () => "light" })).toBe("light");
    expect(readStoredTheme({ getItem: () => "sepia" })).toBeNull();
    expect(readStoredTheme({ getItem: () => null })).toBeNull();
    expect(
      readStoredTheme({
        getItem: () => {
          throw new Error("storage blocked");
        },
      }),
    ).toBeNull();
  });

  test("applyThemeToDocument toggles dark class and colorScheme", () => {
    const classes = new Set<string>();
    const root = {
      classList: {
        toggle: (token: string, force?: boolean) => {
          const shouldAdd = force ?? !classes.has(token);
          if (shouldAdd) {
            classes.add(token);
          } else {
            classes.delete(token);
          }
          return shouldAdd;
        },
      },
      style: { colorScheme: "" },
    } as unknown as HTMLElement;

    applyThemeToDocument("dark", root);
    expect(classes.has("dark")).toBe(true);
    expect(root.style.colorScheme).toBe("dark");

    applyThemeToDocument("light", root);
    expect(classes.has("dark")).toBe(false);
    expect(root.style.colorScheme).toBe("light");
  });

  test("setTheme and toggleTheme persist preference and update document root", () => {
    const store = new Map<string, string>();
    const classes = new Set<string>();
    const fakeDocumentElement = {
      classList: {
        toggle: (token: string, force?: boolean) => {
          const shouldAdd = force ?? !classes.has(token);
          if (shouldAdd) {
            classes.add(token);
          } else {
            classes.delete(token);
          }
          return shouldAdd;
        },
        contains: (token: string) => classes.has(token),
      },
      style: { colorScheme: "" },
    };

    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, value);
        },
      },
    });
    vi.stubGlobal("document", { documentElement: fakeDocumentElement });

    expect(toggleTheme()).toBe("dark");
    expect(store.get(THEME_STORAGE_KEY)).toBe("dark");
    expect(classes.has("dark")).toBe(true);

    expect(toggleTheme()).toBe("light");
    expect(store.get(THEME_STORAGE_KEY)).toBe("light");
    expect(classes.has("dark")).toBe(false);
  });

  test("renders ThemeToggle with 44px touch target and semantic light/dark labels", () => {
    const lightHtml = renderToStaticMarkup(
      <ThemeProvider defaultTheme="light">
        <ThemeToggle />
      </ThemeProvider>,
    );
    expect(lightHtml).toContain('data-slot="theme-toggle"');
    expect(lightHtml).toContain('data-theme="light"');
    expect(lightHtml).toContain("size-11");
    expect(lightHtml).toContain('aria-label="Chuyển sang chế độ tối"');
    expect(lightHtml).toContain('aria-pressed="false"');

    const darkLabelHtml = renderToStaticMarkup(
      <ThemeProvider defaultTheme="dark">
        <ThemeToggle showLabel />
      </ThemeProvider>,
    );
    expect(darkLabelHtml).toContain('data-theme="dark"');
    expect(darkLabelHtml).toContain("min-h-11");
    expect(darkLabelHtml).toContain("Chế độ sáng");
    expect(darkLabelHtml).toContain('aria-pressed="true"');
  });
});

describe("AppShell helpers and layout rendering", () => {
  test("isNavHrefActive matches exact root and nested route prefixes only", () => {
    expect(isNavHrefActive("/", "/")).toBe(true);
    expect(isNavHrefActive("/room", "/")).toBe(false);
    expect(isNavHrefActive("/room", "/room")).toBe(true);
    expect(isNavHrefActive("/room/abc-123", "/room")).toBe(true);
    expect(isNavHrefActive("/roommate", "/room")).toBe(false);
    expect(isNavHrefActive(null, "/gallery")).toBe(false);
  });

  test("getUserInitials builds uppercase initials from name or email", () => {
    expect(getUserInitials("Minh Quân")).toBe("MQ");
    expect(getUserInitials("Quân")).toBe("QU");
    expect(getUserInitials("", "quan@potoo.vn")).toBe("Q");
    expect(getUserInitials("   ", null)).toBe("U");
  });

  test("renders sticky header, nav links, theme toggle, login CTA, and footer for guest", () => {
    const html = renderToStaticMarkup(
      <ThemeProvider>
        <AppShell activePath="/room">
          <main>Nội dung trang</main>
        </AppShell>
      </ThemeProvider>,
    );

    expect(DEFAULT_APP_SHELL_NAV_ITEMS).toHaveLength(3);
    expect(DEFAULT_APP_SHELL_NAV_ITEMS.map((item) => item.label)).toEqual([
      "Trang chủ",
      "Chụp ảnh",
      "Thư viện",
    ]);
    expect(html).toContain('data-slot="app-shell"');
    expect(html).toContain('data-slot="app-shell-header"');
    expect(html).toContain("sticky top-0");
    expect(html).toContain("overflow-x-clip");
    expect(html).toContain("font-display");
    expect(html).toContain("Phô tô bút");
    expect(html).toContain('data-slot="mobile-nav-trigger"');
    expect(html).toContain("min-h-11 min-w-11");
    expect(html).toContain('href="/"');
    expect(html).toContain("Trang chủ");
    expect(html).toContain('href="/room"');
    expect(html).toContain("Chụp ảnh");
    expect(html).toContain('href="/gallery"');
    expect(html).toContain("Thư viện");
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('data-slot="theme-toggle"');
    expect(html).toContain('data-slot="login-link"');
    expect(html).toContain('href="/login"');
    expect(html).toContain("Đăng nhập");
    expect(html).toContain('data-slot="app-shell-footer"');
    expect(html).toContain('href="/privacy"');
    expect(html).toContain("Quyền riêng tư");
    expect(html).toContain("<main>Nội dung trang</main>");
  });

  test("renders user avatar menu trigger instead of login CTA when user is provided", () => {
    const html = renderToStaticMarkup(
      <ThemeProvider>
        <AppShell
          activePath="/gallery"
          user={{ name: "Minh Quân", email: "quan@potoo.vn", avatarUrl: null }}
        >
          <div>Gallery content</div>
        </AppShell>
      </ThemeProvider>,
    );

    expect(html).toContain('data-slot="user-menu-trigger"');
    expect(html).toContain('aria-haspopup="menu"');
    expect(html).toContain('data-slot="user-avatar"');
    expect(html).toContain("MQ");
    expect(html).toContain("Minh Quân");
    expect(html).not.toContain('data-slot="login-link"');
  });

  test("renders avatar image when avatarUrl is provided and supports hideFooter", () => {
    const html = renderToStaticMarkup(
      <ThemeProvider>
        <AppShell
          activePath="/"
          hideFooter
          user={{
            name: "An Nhiên",
            email: "an@potoo.vn",
            avatarUrl: "https://example.com/avatar.png",
          }}
        >
          <div>Booth view</div>
        </AppShell>
      </ThemeProvider>,
    );

    expect(html).toContain('src="https://example.com/avatar.png"');
    expect(html).toContain('alt="An Nhiên"');
    expect(html).not.toContain('data-slot="app-shell-footer"');
  });
});
