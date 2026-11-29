import { z } from "zod";

const emailField = z
  .string()
  .trim()
  .min(1, "Vui lòng nhập email.")
  .pipe(z.email("Email không đúng định dạng."));

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, "Vui lòng nhập mật khẩu.").min(6, "Mật khẩu cần tối thiểu 6 ký tự."),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    email: emailField,
    password: z
      .string()
      .min(1, "Vui lòng nhập mật khẩu.")
      .min(6, "Mật khẩu cần tối thiểu 6 ký tự."),
    confirmPassword: z.string().min(1, "Vui lòng xác nhận mật khẩu."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Mật khẩu xác nhận không khớp.",
    path: ["confirmPassword"],
  });

export type RegisterFormValues = z.infer<typeof registerSchema>;

const AUTH_ROUTE_PREFIXES = ["/login", "/register"] as const;

/** Keep client-side redirects strictly within same-origin non-auth paths. */
export function sanitizeAuthNextPath(value: string | null | undefined, fallback = "/"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return fallback;
  }
  try {
    const parsed = new URL(value, "http://localhost");
    if (parsed.origin !== "http://localhost") {
      return fallback;
    }
    const isAuthTarget = AUTH_ROUTE_PREFIXES.some(
      (prefix) => parsed.pathname === prefix || parsed.pathname.startsWith(`${prefix}/`),
    );
    if (isAuthTarget) {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

/** Build the OAuth / email-confirmation callback URL recognized by /auth/callback. */
export function buildAuthCallbackUrl(origin: string, nextPath: string): string {
  const safeNext = sanitizeAuthNextPath(nextPath, "/");
  const callbackUrl = new URL("/auth/callback", origin);
  if (safeNext !== "/") {
    callbackUrl.searchParams.set("next", safeNext);
  }
  return callbackUrl.toString();
}

/** Map common auth provider errors into clear Vietnamese feedback for Toast notifications. */
export function formatAuthError(error: unknown, fallback: string): string {
  const rawMessage =
    error instanceof Error ? error.message : typeof error === "string" ? error : "";
  const normalized = rawMessage.toLowerCase();

  if (normalized.includes("invalid login credentials")) {
    return "Email hoặc mật khẩu chưa đúng. Vui lòng kiểm tra lại.";
  }
  if (normalized.includes("email not confirmed")) {
    return "Email chưa được xác nhận. Kiểm tra hộp thư để kích hoạt tài khoản.";
  }
  if (
    normalized.includes("user already registered") ||
    normalized.includes("already been registered")
  ) {
    return "Email này đã được đăng ký. Hãy đăng nhập hoặc dùng email khác.";
  }
  if (normalized.includes("rate limit") || normalized.includes("too many requests")) {
    return "Bạn thao tác quá nhiều lần. Vui lòng chờ một lát rồi thử lại.";
  }
  if (normalized.includes("failed to fetch") || normalized.includes("network")) {
    return "Không kết nối được tới máy chủ xác thực. Kiểm tra mạng và thử lại.";
  }

  return rawMessage.trim().length > 0 ? rawMessage : fallback;
}
