import { z } from "zod";
import { translate } from "@/core/i18n/translate";

const emailField = z
  .string()
  .trim()
  .min(1, translate("shell.authErrors.emailRequired"))
  .pipe(z.email(translate("shell.authErrors.emailInvalid")));

export const loginSchema = z.object({
  email: emailField,
  password: z
    .string()
    .min(1, translate("shell.authErrors.passwordRequired"))
    .min(6, translate("shell.authErrors.passwordShort")),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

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

function errorMessageOf(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "";
}

/** Map common auth provider errors into clear Vietnamese feedback for Toast notifications. */
export function formatAuthError(error: unknown, fallback: string): string {
  const rawMessage = errorMessageOf(error);
  const normalized = rawMessage.toLowerCase();

  if (normalized.includes("invalid login credentials")) {
    return translate("shell.authErrors.badCredentials");
  }
  if (normalized.includes("email not confirmed")) {
    return translate("shell.authErrors.emailUnconfirmed");
  }
  if (
    normalized.includes("user already registered") ||
    normalized.includes("already been registered")
  ) {
    return translate("shell.authErrors.alreadyRegistered");
  }
  if (normalized.includes("rate limit") || normalized.includes("too many requests")) {
    return translate("shell.authErrors.rateLimited");
  }
  if (normalized.includes("failed to fetch") || normalized.includes("network")) {
    return translate("shell.authErrors.network");
  }

  return rawMessage.trim().length > 0 ? rawMessage : fallback;
}
