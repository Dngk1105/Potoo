import { describe, expect, test } from "vitest";
import { contentSecurityPolicy, securityHeaders } from "./security-headers";

const cloud = {
  supabaseUrl: "https://abc.supabase.co",
  livekitUrl: "wss://potoo.livekit.cloud",
};

function sources(policy: string, name: string): string[] {
  const directive = policy.split("; ").find((part) => part.startsWith(`${name} `));
  return directive?.split(" ").slice(1) ?? [];
}

describe("security headers", () => {
  test("sends the five headers", () => {
    expect(securityHeaders(cloud).map(({ key }) => key)).toEqual([
      "Content-Security-Policy",
      "X-Content-Type-Options",
      "X-Frame-Options",
      "Referrer-Policy",
      "Permissions-Policy",
    ]);
  });

  test("lets the page reach its own Supabase and LiveKit, also over WebSocket", () => {
    const connect = sources(contentSecurityPolicy(cloud), "connect-src");
    expect(connect).toContain("https://abc.supabase.co");
    expect(connect).toContain("wss://potoo.livekit.cloud");
    expect(connect).toContain("wss://*.livekit.cloud");
  });

  test("uses plain schemes for local services, without LiveKit Cloud", () => {
    const policy = contentSecurityPolicy({
      supabaseUrl: "http://127.0.0.1:54321",
      livekitUrl: "ws://localhost:7880",
    });
    const connect = sources(policy, "connect-src");
    expect(connect).toContain("http://127.0.0.1:54321");
    expect(connect).toContain("ws://localhost:7880");
    expect(policy).not.toContain("livekit.cloud");
  });

  test("allows eval and any WebSocket in development only", () => {
    expect(sources(contentSecurityPolicy(cloud), "script-src")).not.toContain("'unsafe-eval'");
    expect(sources(contentSecurityPolicy(cloud), "connect-src")).not.toContain("ws:");
    const dev = contentSecurityPolicy({ ...cloud, dev: true });
    expect(sources(dev, "script-src")).toContain("'unsafe-eval'");
  });

  test("never allows framing or plugins, and survives missing or broken URLs", () => {
    const policy = contentSecurityPolicy({ supabaseUrl: "not a url" });
    expect(sources(policy, "frame-ancestors")).toEqual(["'none'"]);
    expect(sources(policy, "object-src")).toEqual(["'none'"]);
    expect(policy).not.toContain("undefined");
  });
});
