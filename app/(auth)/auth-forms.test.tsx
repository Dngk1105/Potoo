import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import type { AuthPort } from "@/core/contracts";
import { ToastProvider } from "@/core/ui";
import { LoginFormView } from "./_components/login-form";
import { RegisterFormView } from "./_components/register-form";
import { startGoogleSignIn, submitEmailSignIn, submitEmailSignUp } from "./_lib/auth-actions";
import {
  buildAuthCallbackUrl,
  formatAuthError,
  loginSchema,
  registerSchema,
  sanitizeAuthNextPath,
} from "./_lib/auth-validation";

function createMockAuthPort(overrides: Partial<AuthPort> = {}): AuthPort {
  return {
    currentUser: vi.fn(async () => null),
    signIn: vi.fn(async () => ({
      status: "signed-in" as const,
      user: { id: "user-1", email: "quan@potoo.vn" },
    })),
    signUp: vi.fn(async () => ({ status: "confirmation-required" as const })),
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

  test("registerSchema enforces matching confirmPassword", () => {
    const mismatch = registerSchema.safeParse({
      email: "quan@potoo.vn",
      password: "password123",
      confirmPassword: "password456",
    });
    expect(mismatch.success).toBe(false);
    if (!mismatch.success) {
      expect(mismatch.error.issues[0]?.path).toEqual(["confirmPassword"]);
      expect(mismatch.error.issues[0]?.message).toBe("Mật khẩu xác nhận không khớp.");
    }

    const valid = registerSchema.safeParse({
      email: "quan@potoo.vn",
      password: "password123",
      confirmPassword: "password123",
    });
    expect(valid.success).toBe(true);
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

  test("submitEmailSignUp handles both confirmation-required and signed-in results", async () => {
    const confirmationPort = createMockAuthPort({
      signUp: vi.fn(async () => ({ status: "confirmation-required" as const })),
    });
    const confirmationOutcome = await submitEmailSignUp(
      confirmationPort,
      { email: "quan@potoo.vn", password: "password123", confirmPassword: "password123" },
      "https://potoo.app",
      "/room",
    );
    expect(confirmationPort.signUp).toHaveBeenCalledWith({
      email: "quan@potoo.vn",
      password: "password123",
      redirectTo: "https://potoo.app/auth/callback?next=%2Froom",
    });
    expect(confirmationOutcome).toEqual({
      ok: true,
      status: "confirmation-required",
      email: "quan@potoo.vn",
    });

    const immediatePort = createMockAuthPort({
      signUp: vi.fn(async () => ({
        status: "signed-in" as const,
        user: { id: "user-2", email: "new@potoo.vn" },
      })),
    });
    const signedInOutcome = await submitEmailSignUp(
      immediatePort,
      { email: "new@potoo.vn", password: "password123", confirmPassword: "password123" },
      "https://potoo.app",
      "/gallery",
    );
    expect(signedInOutcome).toEqual({
      ok: true,
      status: "signed-in",
      destination: "/gallery",
      user: { id: "user-2", email: "new@potoo.vn" },
    });
  });
});

describe("LoginFormView and RegisterFormView rendering", () => {
  test("renders login form with Google button, email/password inputs, touch targets, and register link", () => {
    const html = renderToStaticMarkup(
      <ToastProvider>
        <LoginFormView nextPath="/room/abc" authCallbackError />
      </ToastProvider>,
    );

    expect(html).toContain('data-slot="login-card"');
    expect(html).toContain('data-slot="google-signin-button"');
    expect(html).toContain("Đăng nhập với Google");
    expect(html).toContain('id="login-email"');
    expect(html).toContain('id="login-password"');
    expect(html).toContain("min-h-11");
    expect(html).toContain("size-11");
    expect(html).toContain('href="/register?next=%2Froom%2Fabc"');
    expect(html).toContain("Phiên xác thực không hoàn tất");
    // Enforce design system rule: no hardcoded hex colors in UI markup.
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  test("renders register form and confirmation-required state cleanly", () => {
    const formHtml = renderToStaticMarkup(
      <ToastProvider>
        <RegisterFormView nextPath="/gallery" />
      </ToastProvider>,
    );

    expect(formHtml).toContain('data-slot="register-card"');
    expect(formHtml).toContain('id="register-email"');
    expect(formHtml).toContain('id="register-password"');
    expect(formHtml).toContain('id="register-confirm-password"');
    expect(formHtml).toContain('href="/login?next=%2Fgallery"');
    expect(formHtml).not.toMatch(/#[0-9a-fA-F]{3,8}/);

    const confirmHtml = renderToStaticMarkup(
      <ToastProvider>
        <RegisterFormView initialConfirmationEmail="quan@potoo.vn" nextPath="/gallery" />
      </ToastProvider>,
    );

    expect(confirmHtml).toContain('data-slot="register-confirmation-card"');
    expect(confirmHtml).toContain("Kiểm tra email để xác nhận");
    expect(confirmHtml).toContain("quan@potoo.vn");
    expect(confirmHtml).toContain('href="/login?next=%2Fgallery"');
  });
});
