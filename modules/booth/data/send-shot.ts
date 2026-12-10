import type { SupabaseClient } from "@supabase/supabase-js";
import type { StoragePort } from "@/core/contracts";
import type { ShotLook } from "@/modules/strip";

import { maskPath } from "./session";

const RETRY_MS = 2000;

const pathOf = (shot: Pick<ShotToSend, "sessionId" | "round" | "attempt" | "userId">) =>
  `sessions/${shot.sessionId}/${shot.round}-${shot.attempt}/${shot.userId}.jpg`;

export type ShotToSend = {
  sessionId: string;
  userId: string;
  round: number;
  attempt: number;
  image: Blob;
  look: ShotLook;
};

async function record(shot: ShotToSend): Promise<"recorded" | "too-late" | "not-yet"> {
  const response = await fetch(`/api/sessions/${shot.sessionId}/shots`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ round: shot.round, attempt: shot.attempt, look: shot.look }),
  }).catch(() => null);
  if (response?.ok) return "recorded";
  // 400 would only be refused again.
  if (response?.status === 403 || response?.status === 400) return "too-late";
  if (response?.status !== 409) return "not-yet";
  const body = await response.json().catch(() => null);
  return body?.error?.code === "STALE" ? "too-late" : "not-yet";
}

/**
 * Uploads and then records a shot, trying again while the network is bad. Resolves to false when it
 * is no longer wanted: `signal` aborted, the session ended, or the round is being taken again.
 */
export async function sendShot(
  storage: StoragePort,
  shot: ShotToSend,
  signal: AbortSignal,
): Promise<boolean> {
  const path = pathOf(shot);
  const upload = () => storage.upload({ bucket: "media", path, body: shot.image });
  let kept = (await upload()).ok;
  while (!signal.aborted) {
    const result = await record(shot);
    if (result !== "not-yet") return result === "recorded";
    await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
    if (signal.aborted) return false;
    // A failed upload waits in the storage adapter's queue; without a queue we still hold the image.
    if (kept) await storage.flushPending();
    else kept = (await upload()).ok;
  }
  return false;
}

const MASK_TRIES = 3;

/** Without its mask a shot shows with its background, so this gives up rather than stop the round. */
export async function sendMask(
  client: SupabaseClient,
  shot: Pick<ShotToSend, "sessionId" | "round" | "attempt" | "userId">,
  mask: Blob,
) {
  const bucket = client.storage.from("media");
  for (let i = 0; i < MASK_TRIES; i++) {
    const path = maskPath(pathOf(shot));
    const { error } = await bucket.upload(path, mask, { contentType: "image/png" });
    if (!error) return;
  }
}
