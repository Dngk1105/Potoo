import { describe, expect, it, vi } from "vitest";
import { TokenVerifier } from "livekit-server-sdk";

vi.mock("server-only", () => ({}));
import { issueWorkerToken } from "./livekit-server";
import { isWorkerIdentity } from "./worker-identity";

const config = {
  wsUrl: "wss://x.test",
  httpUrl: "https://x.test",
  apiKey: "key",
  apiSecret: "secret".repeat(8),
};

describe("issueWorkerToken", () => {
  it("names the worker by job and lets it publish video only, in one room", async () => {
    const jwt = await issueWorkerToken(config, { roomId: "ROOM-1", jobId: "job-1", userId: "u1" });
    const claims = await new TokenVerifier(config.apiKey, config.apiSecret).verify(jwt);
    expect(claims.sub).toBe("worker:job-1");
    expect(claims.video).toMatchObject({
      room: "room-1",
      roomJoin: true,
      canPublish: true,
      canPublishData: false,
      canUpdateOwnMetadata: false,
      canPublishSources: ["camera"],
    });
    expect(claims.attributes).toEqual({ role: "worker", userId: "u1" });
    expect(claims.exp! - claims.nbf!).toBeLessThanOrEqual(60);
  });

  it("tells workers from people by the prefix", () => {
    expect(isWorkerIdentity("worker:abc")).toBe(true);
    expect(isWorkerIdentity("00000000-0000-4000-8000-0000000000a1")).toBe(false);
  });
});
