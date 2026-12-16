import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { isInAppBrowser } from "@/app/open-in-browser/in-app-browser";
import { createSupabaseServerAuthClient } from "@/core/adapters";

const PROTECTED_ROUTE_PREFIXES = ["/room", "/gallery", "/studio", "/profile", "/account"] as const;
const AUTH_ROUTE_PREFIXES = ["/login", "/register"] as const;

function matchesRoutePrefix(pathname: string, prefixes: readonly string[]): boolean {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function isProtectedRoute(pathname: string): boolean {
  return matchesRoutePrefix(pathname, PROTECTED_ROUTE_PREFIXES);
}

export function isAuthRoute(pathname: string): boolean {
  return matchesRoutePrefix(pathname, AUTH_ROUTE_PREFIXES);
}

/** Reject external, protocol-relative, backslash, or auth-loop redirect targets. */
export function sanitizeRedirectPath(value: string | null | undefined, fallback = "/"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return fallback;
  }
  try {
    const parsed = new URL(value, "http://localhost");
    if (parsed.origin !== "http://localhost") return fallback;
    if (isAuthRoute(parsed.pathname)) return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

function redirectPreservingCookies(
  target: URL,
  sourceResponse: NextResponse,
  extraHeaders: Headers,
): NextResponse {
  const redirectResponse = NextResponse.redirect(target);
  for (const cookie of sourceResponse.cookies.getAll()) {
    redirectResponse.cookies.set(cookie);
  }
  extraHeaders.forEach((value, name) => {
    redirectResponse.headers.set(name, value);
  });
  return redirectResponse;
}

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return response;

  const responseHeaders = new Headers();
  const client = createSupabaseServerAuthClient(url, key, {
    getAll: () => request.cookies.getAll(),
    setAll: (cookies, headers) => {
      for (const { name, value } of cookies) request.cookies.set(name, value);
      const previous = response;
      response = NextResponse.next({ request });
      for (const cookie of previous.cookies.getAll()) response.cookies.set(cookie);
      for (const { name, value, options } of cookies) response.cookies.set(name, value, options);
      for (const [name, value] of Object.entries(headers)) responseHeaders.set(name, value);
      responseHeaders.forEach((value, name) => response.headers.set(name, value));
    },
  });

  const claimsResult = await client.auth.getClaims();
  const isAuthenticated = Boolean(claimsResult?.data?.claims && !claimsResult.error);
  const { pathname, search } = request.nextUrl;

  // Zalo, Messenger and the like cannot sign in with Google; send them to a page that says so.
  if (
    !isAuthenticated &&
    (isProtectedRoute(pathname) || isAuthRoute(pathname)) &&
    isInAppBrowser(request.headers.get("user-agent"))
  ) {
    const target = isAuthRoute(pathname)
      ? sanitizeRedirectPath(request.nextUrl.searchParams.get("next"), "/")
      : `${pathname}${search}`;
    const openUrl = new URL("/open-in-browser", request.url);
    openUrl.searchParams.set("next", target);
    return redirectPreservingCookies(openUrl, response, responseHeaders);
  }

  if (!isAuthenticated && isProtectedRoute(pathname)) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return redirectPreservingCookies(loginUrl, response, responseHeaders);
  }

  if (isAuthenticated && isAuthRoute(pathname)) {
    const destination = sanitizeRedirectPath(request.nextUrl.searchParams.get("next"), "/");
    return redirectPreservingCookies(new URL(destination, request.url), response, responseHeaders);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!auth/callback|vision/|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
