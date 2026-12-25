import { generateKeyPairSync, randomBytes } from "node:crypto";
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
  START_SHOT_SIGNING_KEY: randomBytes(32).toString("base64url"),
  START_SHOT_ED25519_PRIVATE_KEY: generateKeyPairSync("ed25519")
    .privateKey.export({ type: "pkcs8", format: "der" })
    .toString("base64url"),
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
    expect(Object.values(body.checks)).toEqual(Array(7).fill("ok"));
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
      startShotKeys: "missing",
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
      startShotKeys: "ok",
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

  it("reports START_SHOT keys that are missing or malformed", async () => {
    setEnv({ START_SHOT_ED25519_PRIVATE_KEY: "" });
    expect((await check()).body.checks.startShotKeys).toBe("missing");
    setEnv({ START_SHOT_ED25519_PRIVATE_KEY: "not-a-key" });
    const { status, body } = await check();
    expect(status).toBe(503);
    expect(body.checks.startShotKeys).toBe("rejected");
  });

  it("treats a malformed URL as the wrong environment", async () => {
    setEnv({ NEXT_PUBLIC_SUPABASE_URL: "not a url" });
    const { body } = await check();
    expect(body.checks.supabaseUrl).toBe("wrong-environment");
    expect(body.checks.supabaseSecretKey).toBe("wrong-environment");
  });

  it("never returns secret values", async () => {
    const text = JSON.stringify((await check()).body);
    const { START_SHOT_SIGNING_KEY, START_SHOT_ED25519_PRIVATE_KEY } = LOCAL;
    for (const value of [
      "publishable",
      "secret",
      "livekit-secret",
      START_SHOT_SIGNING_KEY,
      START_SHOT_ED25519_PRIVATE_KEY,
    ])
      expect(text).not.toContain(value);
  });
});
