import type { MediaSource, RoomBus, RoomPort } from "@/core/contracts";
import { createWebcamMediaSource } from "./media-source";
import { createRealRealtime } from "./realtime";
import { createStartShotHttp } from "./start-shot-http";

type Fetch = typeof globalThis.fetch;

/**
 * Browser factories for `createAdapterSelector(config, factories)` when an adapter mode is `real`.
 * Credentials come from the same-origin token route, so the caller must be signed in.
 */
export function createRealAdapterFactories(
  fetcher: Fetch = (...args) => globalThis.fetch(...args),
): {
  realRealtime: () => { room: RoomPort; bus: RoomBus };
  realMedia: () => MediaSource;
} {
  return {
    realRealtime() {
      const shot = createStartShotHttp(fetcher);
      return createRealRealtime({
        getCredentials: (roomId) => fetchLiveKitCredentials(fetcher, roomId),
        issueStartShot: shot.issueStartShot,
        preverifyStartShot: shot.preverifyStartShot,
        verifyStartShot: shot.verifyStartShot,
      });
    },
    realMedia: createWebcamMediaSource,
  };
}

export async function fetchLiveKitCredentials(
  fetcher: Fetch,
  roomId: string,
): Promise<{ url: string; token: string }> {
  const response = await fetcher(`/api/rooms/${encodeURIComponent(roomId)}/livekit-token`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
    credentials: "same-origin",
    cache: "no-store",
    redirect: "error",
  });
  if (!response.ok) throw new Error(`LiveKit token request failed (${response.status})`);
  const value: unknown = await response.json();
  const { url, token } = (value ?? {}) as { url?: unknown; token?: unknown };
  // The server returns null credentials when its REALTIME_ADAPTER is mock.
  if (typeof url !== "string" || typeof token !== "string" || !url || !token)
    throw new Error("Server is not issuing real LiveKit credentials; check REALTIME_ADAPTER");
  return { url, token };
}
