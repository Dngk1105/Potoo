import type { StoragePort } from "@/core/contracts";
import type { Db } from "@/core/db";
import type { ShotLook } from "@/modules/strip";
import {
  elapsedPerformanceTime,
  performanceTime,
  reportPerformance,
  responseOutcome,
  startRequestTiming,
} from "@/core/adapters";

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

async function observeRecordBody(
  response: Response,
  finish: ReturnType<typeof startRequestTiming>,
) {
  try {
    const reader = response.body?.getReader();
    let size = 0;
    if (reader) {
      for (;;) {
        const chunk = await reader.read();
        if (chunk.done) break;
        size += chunk.value.length;
        if (size > 65_536) {
          void reader.cancel().catch(() => {});
          finish("response_error", response);
          return;
        }
      }
    }
    finish(responseOutcome(response.status), response);
  } catch {
    finish("network_error", response);
  }
}

async function record(shot: ShotToSend): Promise<"recorded" | "too-late" | "not-yet"> {
  const finish = startRequestTiming("shot_record");
  const response = await fetch(`/api/sessions/${shot.sessionId}/shots`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ round: shot.round, attempt: shot.attempt, look: shot.look }),
  }).catch(() => null);
  if (!response) {
    finish("network_error");
    return "not-yet";
  }
  if (response.status !== 409) void observeRecordBody(response, finish);
  if (response.ok) return "recorded";
  // 400 would only be refused again.
  if (response.status === 403 || response.status === 400) return "too-late";
  if (response.status !== 409) return "not-yet";
  const body = await response.json().catch(() => null);
  finish(responseOutcome(response.status), response);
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
  reportPerformance("shot_upload_bytes", shot.image.size);
  const upload = async () => {
    const started = performanceTime();
    const result = await storage.upload({ bucket: "media", path, body: shot.image });
    if (!result.ok) reportPerformance("shot_upload_result", 0);
    else if (result.data.status === "queued") reportPerformance("shot_upload_result", 2);
    else {
      reportPerformance("shot_upload_result", 1);
      const duration = elapsedPerformanceTime(started);
      if (duration !== null) reportPerformance("shot_upload_ms", duration);
    }
    return result;
  };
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
  client: Db,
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
