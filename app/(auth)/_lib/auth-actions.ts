import type { AuthPort, AuthUser } from "@/core/contracts";
import {
  buildAuthCallbackUrl,
  formatAuthError,
  sanitizeAuthNextPath,
  type LoginFormValues,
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
