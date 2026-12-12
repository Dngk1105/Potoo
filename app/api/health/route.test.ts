import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({ connection: async () => {} }));
import { GET } from "./route";

const LOCAL = {
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "publishable",
  SUPABASE_SECRET_KEY: "secret",
  NEXT_PUBLIC_LIVEKIT_URL: "ws://localhost:7880",
  LIVEKIT_API_KEY: "key",
  LIVEKIT_API_SECRET: "livekit-secret",
  SHOT_RETENTION_HOURS: "5",
};

const fetchMock = vi.fn();

function setEnv(values: Record<string, string | undefined>) {
  for (const [name, value] of Object.entries(values)) vi.stubEnv(name, value);
}

async function check() {
  const response = await GET();
  return { status: response.status, body: await response.json() };
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));
  setEnv({ VERCEL_ENV: undefined, ...LOCAL });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe("health check", () => {
  it("reports ok for a complete local setup", async () => {
    const { status, body } = await check();
    expect(status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.env).toBe("local");
    expect(Object.values(body.checks)).toEqual(Array(6).fill("ok"));
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("reports missing for every unset variable without calling services", async () => {
    setEnv(Object.fromEntries(Object.keys(LOCAL).map((name) => [name, ""])));
    const { status, body } = await check();
    expect(status).toBe(503);
    expect(body.checks).toEqual({
      supabaseUrl: "missing",
      supabasePublishableKey: "missing",
      supabaseSecretKey: "missing",
      livekitUrl: "missing",
      livekitKeys: "missing",
      shotRetentionHours: "missing",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports wrong-environment when hosts and retention belong to another environment", async () => {
    setEnv({ VERCEL_ENV: "production" });
    const { status, body } = await check();
    expect(status).toBe(503);
    expect(body.env).toBe("production");
    expect(body.checks).toEqual({
      supabaseUrl: "wrong-environment",
      supabasePublishableKey: "wrong-environment",
      supabaseSecretKey: "wrong-environment",
      livekitUrl: "wrong-environment",
      livekitKeys: "wrong-environment",
      shotRetentionHours: "wrong-environment",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("maps preview deployments to staging", async () => {
    setEnv({ VERCEL_ENV: "preview" });
    expect((await check()).body.env).toBe("staging");
  });

  it("reports rejected keys and unreachable services", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response("{}", { status: 401 }))
      .mockRejectedValueOnce(new Error("down"))
      .mockResolvedValueOnce(new Response("{}", { status: 200 }));
    const { status, body } = await check();
    expect(status).toBe(503);
    expect(body.checks.supabasePublishableKey).toBe("rejected");
    expect(body.checks.supabaseSecretKey).toBe("unreachable");
    expect(body.checks.livekitKeys).toBe("ok");
  });

  it("treats a malformed URL as the wrong environment", async () => {
    setEnv({ NEXT_PUBLIC_SUPABASE_URL: "not a url" });
    const { body } = await check();
    expect(body.checks.supabaseUrl).toBe("wrong-environment");
    expect(body.checks.supabaseSecretKey).toBe("wrong-environment");
  });

  it("never returns secret values", async () => {
    const text = JSON.stringify((await check()).body);
    for (const value of ["publishable", "secret", "livekit-secret"])
      expect(text).not.toContain(value);
  });
});
