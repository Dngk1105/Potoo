import type { AuthPort, AuthUser } from "@/core/contracts";
import {
  buildAuthCallbackUrl,
  formatAuthError,
  sanitizeAuthNextPath,
  type LoginFormValues,
  type RegisterFormValues,
} from "./auth-validation";

const AUTH_UNAVAILABLE_MESSAGE =
  "Chưa cấu hình máy chủ xác thực. Vui lòng kiểm tra biến môi trường Supabase.";

export type EmailSignInOutcome =
  { ok: true; destination: string; user: AuthUser } | { ok: false; message: string };

export async function submitEmailSignIn(
  authPort: AuthPort | null,
  values: LoginFormValues,
  nextPath: string,
): Promise<EmailSignInOutcome> {
  if (!authPort) {
    return { ok: false, message: AUTH_UNAVAILABLE_MESSAGE };
  }

  try {
    const result = await authPort.signIn({
      method: "email",
      email: values.email.trim(),
      password: values.password,
    });
    if (result.status !== "signed-in") {
      return { ok: false, message: "Phản hồi đăng nhập không hợp lệ. Vui lòng thử lại." };
    }
    return {
      ok: true,
      destination: sanitizeAuthNextPath(nextPath, "/"),
      user: result.user,
    };
  } catch (error) {
    return {
      ok: false,
      message: formatAuthError(error, "Đăng nhập không thành công. Vui lòng thử lại."),
    };
  }
}

export type GoogleSignInOutcome =
  | { ok: true; status: "redirect"; url: string }
  | { ok: true; status: "signed-in"; destination: string; user: AuthUser }
  | { ok: false; message: string };

export async function startGoogleSignIn(
  authPort: AuthPort | null,
  origin: string,
  nextPath: string,
): Promise<GoogleSignInOutcome> {
  if (!authPort) {
    return { ok: false, message: AUTH_UNAVAILABLE_MESSAGE };
  }

  try {
    const redirectTo = buildAuthCallbackUrl(origin, nextPath);
    const result = await authPort.signIn({ method: "google", redirectTo });
    if (result.status === "redirect") {
      return { ok: true, status: "redirect", url: result.url };
    }
    return {
      ok: true,
      status: "signed-in",
      destination: sanitizeAuthNextPath(nextPath, "/"),
      user: result.user,
    };
  } catch (error) {
    return {
      ok: false,
      message: formatAuthError(error, "Không thể kết nối Google lúc này. Vui lòng thử lại."),
    };
  }
}

export type EmailSignUpOutcome =
  | { ok: true; status: "confirmation-required"; email: string }
  | { ok: true; status: "signed-in"; destination: string; user: AuthUser }
  | { ok: false; message: string };

export async function submitEmailSignUp(
  authPort: AuthPort | null,
  values: RegisterFormValues,
  origin: string,
  nextPath: string,
): Promise<EmailSignUpOutcome> {
  if (!authPort) {
    return { ok: false, message: AUTH_UNAVAILABLE_MESSAGE };
  }

  const normalizedEmail = values.email.trim();
  try {
    const redirectTo = buildAuthCallbackUrl(origin, nextPath);
    const result = await authPort.signUp({
      email: normalizedEmail,
      password: values.password,
      redirectTo,
    });

    if (result.status === "confirmation-required") {
      return { ok: true, status: "confirmation-required", email: normalizedEmail };
    }
    return {
      ok: true,
      status: "signed-in",
      destination: sanitizeAuthNextPath(nextPath, "/"),
      user: result.user,
    };
  } catch (error) {
    return {
      ok: false,
      message: formatAuthError(error, "Đăng ký tài khoản không thành công. Vui lòng thử lại."),
    };
  }
}
