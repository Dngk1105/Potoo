import { describe, expect, it, test, vi } from "vitest";
import { createRealAdapterFactories, fetchLiveKitCredentials } from "./factories";

const roomId = "00000000-0000-4000-8000-000000000001";
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("fetchLiveKitCredentials", () => {
  it("posts an empty body to the same-origin token route", async () => {
    const fetcher = vi.fn().mockResolvedValue(json({ url: "wss://x", token: "t", role: "host" }));
    await expect(fetchLiveKitCredentials(fetcher, roomId)).resolves.toEqual({
      url: "wss://x",
      token: "t",
    });
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe(`/api/rooms/${roomId}/livekit-token`);
    expect(init).toMatchObject({ method: "POST", body: "{}", credentials: "same-origin" });
  });

  it("refuses an answer without credentials", async () => {
    const fetcher = vi.fn().mockResolvedValue(json({ url: null, token: null, role: "host" }));
    await expect(fetchLiveKitCredentials(fetcher, roomId)).rejects.toThrow(/credentials/);
  });

  it("surfaces the route status on refusal", async () => {
    const fetcher = vi.fn().mockResolvedValue(json({ error: {} }, 403));
    await expect(fetchLiveKitCredentials(fetcher, roomId)).rejects.toThrow("403");
  });
});

test("creating the adapters does not call the network", () => {
  const fetcher = vi.fn();
  const { realRealtime, realMedia } = createRealAdapterFactories(fetcher);
  expect(realRealtime().room.join).toBeTypeOf("function");
  expect(realMedia().getStream).toBeTypeOf("function");
  expect(fetcher).not.toHaveBeenCalled();
});
