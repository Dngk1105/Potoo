import * as React from "react";
import { describe, expect, test, vi } from "vitest";
import type { AuthPort } from "@/core/contracts";
import { renderWithIntl, tr } from "@/core/i18n/test-utils";
import { ToastProvider } from "@/core/ui";
import { LoginFormView } from "./_components/login-form";
import { startGoogleSignIn, submitEmailSignIn } from "./_lib/auth-actions";
import {
  buildAuthCallbackUrl,
  formatAuthError,
  loginSchema,
  sanitizeAuthNextPath,
} from "./_lib/auth-validation";

function createMockAuthPort(overrides: Partial<AuthPort> = {}): AuthPort {
  return {
    currentUser: vi.fn(async () => null),
    signIn: vi.fn(async () => ({
      status: "signed-in" as const,
      user: { id: "user-1", email: "quan@potoo.vn" },
    })),
    signOut: vi.fn(async () => undefined),
    onChange: vi.fn(() => () => undefined),
    ...overrides,
  };
}

describe("auth validation schemas and helpers", () => {
  test("loginSchema validates email format and minimum password length", () => {
    expect(loginSchema.safeParse({ email: "", password: "" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "not-an-email", password: "secret" }).success).toBe(
      false,
    );
    expect(loginSchema.safeParse({ email: "quan@potoo.vn", password: "123" }).success).toBe(false);

    const valid = loginSchema.safeParse({ email: "  quan@potoo.vn ", password: "password123" });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.email).toBe("quan@potoo.vn");
    }
  });

  test("sanitizeAuthNextPath and buildAuthCallbackUrl block open redirects", () => {
    expect(sanitizeAuthNextPath("/room/abc?pin=1234")).toBe("/room/abc?pin=1234");
    expect(sanitizeAuthNextPath("https://evil.example")).toBe("/");
    expect(sanitizeAuthNextPath("//evil.example")).toBe("/");
    expect(sanitizeAuthNextPath("/login")).toBe("/");
    expect(sanitizeAuthNextPath("/register")).toBe("/");

    expect(buildAuthCallbackUrl("https://app.example", "/")).toBe(
      "https://app.example/auth/callback",
    );
    expect(buildAuthCallbackUrl("https://app.example", "/gallery/strip-1")).toBe(
      "https://app.example/auth/callback?next=%2Fgallery%2Fstrip-1",
    );
    expect(buildAuthCallbackUrl("https://app.example", "https://evil.example")).toBe(
      "https://app.example/auth/callback",
    );
  });

  test("formatAuthError maps known auth provider messages into Vietnamese", () => {
    expect(formatAuthError(new Error("Invalid login credentials"), "fallback")).toContain(
      "Email hoặc mật khẩu chưa đúng",
    );
    expect(formatAuthError(new Error("Email not confirmed"), "fallback")).toContain(
      "Email chưa được xác nhận",
    );
    expect(formatAuthError(new Error("User already registered"), "fallback")).toContain(
      "Email này đã được đăng ký",
    );
    expect(formatAuthError(new Error("Failed to fetch"), "fallback")).toContain(
      "Không kết nối được",
    );
    expect(formatAuthError(null, "Lỗi mặc định")).toBe("Lỗi mặc định");
  });
});

describe("auth actions via AuthPort", () => {
  test("submitEmailSignIn delegates to AuthPort and sanitizes destination", async () => {
    const authPort = createMockAuthPort();
    const result = await submitEmailSignIn(
      authPort,
      { email: " quan@potoo.vn ", password: "password123" },
      "/room/lobby-1",
    );

    expect(authPort.signIn).toHaveBeenCalledWith({
      method: "email",
      email: "quan@potoo.vn",
      password: "password123",
    });
    expect(result).toEqual({
      ok: true,
      destination: "/room/lobby-1",
      user: { id: "user-1", email: "quan@potoo.vn" },
    });
  });

  test("submitEmailSignIn surfaces server errors and missing AuthPort safely", async () => {
    const missing = await submitEmailSignIn(
      null,
      { email: "quan@potoo.vn", password: "password123" },
      "/",
    );
    expect(missing.ok).toBe(false);

    const authPort = createMockAuthPort({
      signIn: vi.fn(async () => {
        throw new Error("Invalid login credentials");
      }),
    });
    const failed = await submitEmailSignIn(
      authPort,
      { email: "quan@potoo.vn", password: "wrong-password" },
      "/",
    );
    expect(failed).toEqual({
      ok: false,
      message: "Email hoặc mật khẩu chưa đúng. Vui lòng kiểm tra lại.",
    });
  });

  test("startGoogleSignIn passes callback URL and returns OAuth redirect URL", async () => {
    const authPort = createMockAuthPort({
      signIn: vi.fn(async () => ({
        status: "redirect" as const,
        url: "https://accounts.google.com/o/oauth2/auth",
      })),
    });

    const outcome = await startGoogleSignIn(authPort, "https://potoo.app", "/gallery");
    expect(authPort.signIn).toHaveBeenCalledWith({
      method: "google",
      redirectTo: "https://potoo.app/auth/callback?next=%2Fgallery",
    });
    expect(outcome).toEqual({
      ok: true,
      status: "redirect",
      url: "https://accounts.google.com/o/oauth2/auth",
    });
  });
});

describe("LoginFormView rendering", () => {
  test("renders login form with Google button and dev sample accounts, no email form or register link", () => {
    const html = renderWithIntl(
      <ToastProvider>
        <LoginFormView nextPath="/room/abc" authCallbackError />
      </ToastProvider>,
    );

    expect(html).toContain('data-slot="login-card"');
    expect(html).toContain('data-slot="google-signin-button"');
    expect(html).toContain(tr("shell.login.googleButton"));
    expect(html).not.toContain('id="login-email"');
    expect(html).not.toContain("/register");
    expect(html).toContain('data-slot="sample-signin-button"');
    expect(html).toContain(tr("shell.login.callbackError"));
    // Enforce design system rule: no hardcoded hex colors in UI markup.
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});
