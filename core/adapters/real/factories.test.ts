import { describe, expect, it, vi } from "vitest";
import { createAdapterSelector } from "../selector";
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

  it("reports a server running the mock adapter instead of connecting with null", async () => {
    const fetcher = vi.fn().mockResolvedValue(json({ url: null, token: null, role: "host" }));
    await expect(fetchLiveKitCredentials(fetcher, roomId)).rejects.toThrow(/REALTIME_ADAPTER/);
  });

  it("surfaces the route status on refusal", async () => {
    const fetcher = vi.fn().mockResolvedValue(json({ error: {} }, 403));
    await expect(fetchLiveKitCredentials(fetcher, roomId)).rejects.toThrow("403");
  });
});

describe("selector with real factories", () => {
  it("builds real adapters once per scope when config is real", () => {
    const fetcher = vi.fn();
    const selector = createAdapterSelector(
      { realtime: "real", media: "real" },
      createRealAdapterFactories(fetcher),
    );
    const realtime = selector.getRealtime();
    expect(typeof realtime.room.join).toBe("function");
    expect(typeof realtime.bus.send).toBe("function");
    expect(selector.getRealtime()).toBe(realtime);
    expect(typeof selector.getMediaSource().getStream).toBe("function");
    // Creating adapters must not call the network; credentials are fetched on join.
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("still uses mock adapters when config says mock, even with real factories", () => {
    const selector = createAdapterSelector(
      { realtime: "mock", media: "mock" },
      {
        ...createRealAdapterFactories(vi.fn()),
        mockRealtime: { identity: "host-1", getHostIdentity: () => "host-1" },
      },
    );
    expect(selector.getRealtime().room).toBeDefined();
    expect(selector.getMediaSource()).toBeDefined();
  });
});
