import { NextRequest } from "next/server";
import { afterEach, describe, expect, test, vi } from "vitest";
import { proxy, sanitizeRedirectPath } from "./proxy";

const create = vi.hoisted(() => vi.fn());
vi.mock("@/core/adapters", () => ({ createSupabaseServerAuthClient: create }));
afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

function stubSupabaseEnv() {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://localhost:54321");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "public-key");
}

test("refreshes cookies on both downstream request and browser response", async () => {
  stubSupabaseEnv();
  const getClaims = vi.fn(async () => {
    adapter.setAll([{ name: "session", value: "fresh", options: { path: "/", httpOnly: true } }], {
      "Cache-Control": "private, no-store",
    });
  });
  let adapter: {
    setAll: (
      cookies: { name: string; value: string; options: { path: string; httpOnly: boolean } }[],
      headers: Record<string, string>,
    ) => void;
  };
  create.mockImplementation((_url, _key, cookies) => {
    adapter = cookies;
    return { auth: { getClaims } };
  });
  const request = new NextRequest("https://app.example/", {
    headers: { cookie: "session=old; other=value" },
  });
  const response = await proxy(request);
  expect(getClaims).toHaveBeenCalledOnce();
  expect(request.cookies.get("session")?.value).toBe("fresh");
  expect(response.cookies.get("session")?.value).toBe("fresh");
  expect(response.headers.get("x-middleware-request-cookie")).toContain("session=fresh");
  expect(response.headers.get("cache-control")).toContain("no-store");
});

describe("auth route guard", () => {
  test.each(["/", "/login", "/register", "/privacy", "/api/health", "/dev/ui", "/roommate"])(
    "allows unauthenticated access to public route %s",
    async (path) => {
      stubSupabaseEnv();
      const getClaims = vi.fn(async () => ({ data: null, error: null }));
      create.mockReturnValue({ auth: { getClaims } });

      const response = await proxy(new NextRequest(`https://app.example${path}`));
      expect(response.status).toBe(200);
      expect(response.headers.get("location")).toBeNull();
    },
  );

  test.each([
    ["/room", "/room"],
    ["/room/abc-123?pin=9999", "/room/abc-123?pin=9999"],
    ["/gallery", "/gallery"],
    ["/gallery/strip-1", "/gallery/strip-1"],
    ["/studio", "/studio"],
    ["/studio?stripId=abc", "/studio?stripId=abc"],
    ["/profile", "/profile"],
    ["/profile/settings", "/profile/settings"],
    ["/account", "/account"],
  ])(
    "redirects unauthenticated access on protected route %s to /login with next param",
    async (path, expectedNext) => {
      stubSupabaseEnv();
      let adapter:
        | {
            setAll: (
              cookies: { name: string; value: string; options: { path: string } }[],
              headers: Record<string, string>,
            ) => void;
          }
        | undefined;
      const getClaims = vi.fn(async () => {
        adapter?.setAll([{ name: "session", value: "", options: { path: "/" } }], {
          "Cache-Control": "private, no-store",
        });
        return { data: null, error: null };
      });
      create.mockImplementation((_url, _key, cookies) => {
        adapter = cookies;
        return { auth: { getClaims } };
      });

      const response = await proxy(new NextRequest(`https://app.example${path}`));
      expect(response.status).toBe(307);
      const location = new URL(response.headers.get("location") ?? "");
      expect(location.pathname).toBe("/login");
      expect(location.searchParams.get("next")).toBe(expectedNext);
      expect(response.cookies.get("session")?.value).toBe("");
      expect(response.headers.get("cache-control")).toContain("no-store");
    },
  );

  test("allows authenticated users through protected routes", async () => {
    stubSupabaseEnv();
    const getClaims = vi.fn(async () => ({
      data: { claims: { sub: "user-123" } },
      error: null,
    }));
    create.mockReturnValue({ auth: { getClaims } });

    const response = await proxy(new NextRequest("https://app.example/room/abc-123"));
    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
  });

  test("sends signed-out visitors from Zalo to the open-in-browser page, others to login", async () => {
    stubSupabaseEnv();
    create.mockReturnValue({
      auth: { getClaims: vi.fn(async () => ({ data: null, error: null })) },
    });

    const zalo = await proxy(
      new NextRequest("https://app.example/room/abc-123?pin=1", {
        headers: { "user-agent": "Mozilla/5.0 (Linux; Android 13) Chrome/120 Mobile Zalo/22.11" },
      }),
    );
    const location = new URL(zalo.headers.get("location") ?? "");
    expect(location.pathname).toBe("/open-in-browser");
    expect(location.searchParams.get("next")).toBe("/room/abc-123?pin=1");

    const chrome = await proxy(
      new NextRequest("https://app.example/room/abc-123", {
        headers: {
          "user-agent": "Mozilla/5.0 (Linux; Android 13) Chrome/120 Mobile Safari/537.36",
        },
      }),
    );
    expect(new URL(chrome.headers.get("location") ?? "").pathname).toBe("/login");
  });

  test("redirects authenticated users away from /login and /register to next or /", async () => {
    stubSupabaseEnv();
    const getClaims = vi.fn(async () => ({
      data: { claims: { sub: "user-123" } },
      error: null,
    }));
    create.mockReturnValue({ auth: { getClaims } });

    const loginWithNext = await proxy(
      new NextRequest("https://app.example/login?next=%2Fgallery%2Fstrip-9"),
    );
    expect(loginWithNext.status).toBe(307);
    expect(loginWithNext.headers.get("location")).toBe("https://app.example/gallery/strip-9");

    const registerDefault = await proxy(new NextRequest("https://app.example/register"));
    expect(registerDefault.status).toBe(307);
    expect(registerDefault.headers.get("location")).toBe("https://app.example/");

    const loginEvilNext = await proxy(
      new NextRequest("https://app.example/login?next=https://evil.example/phish"),
    );
    expect(loginEvilNext.status).toBe(307);
    expect(loginEvilNext.headers.get("location")).toBe("https://app.example/");
  });

  test("treats claims error as unauthenticated on protected routes", async () => {
    stubSupabaseEnv();
    const getClaims = vi.fn(async () => ({
      data: { claims: { sub: "stale" } },
      error: new Error("invalid jwt"),
    }));
    create.mockReturnValue({ auth: { getClaims } });

    const response = await proxy(new NextRequest("https://app.example/gallery"));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://app.example/login?next=%2Fgallery");
  });

  test("sanitizeRedirectPath blocks external, protocol-relative, backslash, and auth-loop targets", () => {
    expect(sanitizeRedirectPath("/room/123?pin=42")).toBe("/room/123?pin=42");
    expect(sanitizeRedirectPath("https://evil.example")).toBe("/");
    expect(sanitizeRedirectPath("//evil.example/room")).toBe("/");
    expect(sanitizeRedirectPath("/\\evil.example")).toBe("/");
    expect(sanitizeRedirectPath("/login")).toBe("/");
    expect(sanitizeRedirectPath("/register?next=/room")).toBe("/");
    expect(sanitizeRedirectPath(null)).toBe("/");
  });
});
