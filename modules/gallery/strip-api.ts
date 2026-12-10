import type { StripDoc } from "@/modules/strip";

/** One strip as `GET /api/strips` returns it. Strips the caller is not in carry no content. */
export type GalleryStrip = {
  id: string;
  kind: "shared" | "personal";
  createdAt: string;
  mine: boolean;
  saved: boolean;
  /** When an unsaved strip of an ended room goes away; null if it is not going yet. */
  expiresAt: string | null;
  doc?: StripDoc;
  shotUrls?: Record<string, string>;
  /** Of strips with the whole group in a slot, by shot id. */
  maskUrls?: Record<string, string>;
  assetUrls?: Record<string, string>;
};

export async function fetchStrips(
  scope: { roomId?: string; stripId?: string; full?: boolean },
  signal?: AbortSignal,
): Promise<GalleryStrip[]> {
  const query = new URLSearchParams();
  if (scope.roomId) query.set("roomId", scope.roomId);
  if (scope.stripId) query.set("stripId", scope.stripId);
  if (scope.full) query.set("size", "full");
  const response = await fetch(`/api/strips?${query}`, { signal });
  if (!response.ok) throw new Error(`Strips request failed (${response.status})`);
  const body = (await response.json()) as { strips: GalleryStrip[] };
  return body.strips;
}

/** Returns the id of the personal copy. Saving the same strip twice gives the same copy. */
export async function saveStrip(stripId: string): Promise<string> {
  const response = await fetch(`/api/strips/${stripId}/save`, { method: "POST" });
  if (response.status === 409) return stripId;
  if (!response.ok) throw new Error(`Save failed (${response.status})`);
  return ((await response.json()) as { stripId: string }).stripId;
}

/** "còn 5 giờ" or "còn 40 phút"; null when there is no deadline or it has passed. */
export function timeLeft(expiresAt: string | null, now = Date.now()): string | null {
  if (!expiresAt) return null;
  const ms = new Date(expiresAt).getTime() - now;
  if (ms <= 0) return null;
  const minutes = Math.ceil(ms / 60_000);
  return minutes >= 60 ? `còn ${Math.ceil(minutes / 60)} giờ` : `còn ${minutes} phút`;
}
