import type { StripDoc } from "../logic/types";

/** One strip as `GET /api/strips` returns it. Strips the caller is not in carry no content. */
export type ListedStrip = {
  id: string;
  kind: "shared" | "personal";
  createdAt: string;
  /** The room's theme when the strip was shot; the studio shows it in that theme. */
  themeId: string | null;
  mine: boolean;
  saved: boolean;
  /** When an unsaved strip of an ended room goes away; null if it is not going yet. */
  expiresAt: string | null;
  doc?: StripDoc;
  /** By `shots.id`. */
  shotUrls?: Record<string, string>;
  /** Of strips with the whole group in a slot, by `shots.id`. */
  maskUrls?: Record<string, string>;
  assetUrls?: Record<string, string>;
};

/** A strip with its content. */
export type OpenedStrip = ListedStrip &
  Required<Pick<ListedStrip, "doc" | "shotUrls" | "maskUrls" | "assetUrls">>;

async function request(query: Record<string, string>, signal?: AbortSignal) {
  const response = await fetch(`/api/strips?${new URLSearchParams(query)}`, { signal });
  if (!response.ok) throw new StripRequestError(response.status);
  return ((await response.json()) as { strips: ListedStrip[] }).strips;
}

class StripRequestError extends Error {
  constructor(readonly status: number) {
    super(`Strip request failed (${status})`);
  }
}

/** Strips of a room. Shots come as thumbnails. */
export function fetchRoomStrips(roomId: string, signal?: AbortSignal): Promise<ListedStrip[]> {
  return request({ roomId }, signal);
}

/**
 * The caller's own strips: those not saved yet, then at most `limit` saved ones. `before` (the
 * `createdAt` of the last saved one) brings the next page. Shots come as thumbnails.
 */
export function fetchOwnStrips(
  { limit, before }: { limit: number; before?: string },
  signal?: AbortSignal,
): Promise<ListedStrip[]> {
  return request({ limit: String(limit), ...(before && { before }) }, signal);
}

/**
 * One strip with full-size shots, from a room or from the caller's own. Null if there is no
 * such strip or the caller is not in it.
 */
export async function fetchStrip(
  stripId: string,
  { roomId, signal }: { roomId?: string; signal?: AbortSignal } = {},
): Promise<OpenedStrip | null> {
  try {
    const query = { stripId, size: "full", ...(roomId && { roomId }) };
    const [strip] = await request(query, signal);
    return strip?.doc?.slots ? (strip as OpenedStrip) : null;
  } catch (error) {
    // 400: not an id at all, for example from a mistyped address.
    if (error instanceof StripRequestError && error.status === 400) return null;
    throw error;
  }
}

/** Returns the id of the personal copy. Saving the same strip twice gives the same copy. */
export async function saveStrip(stripId: string): Promise<string> {
  const response = await fetch(`/api/strips/${stripId}/save`, { method: "POST" });
  // 409: already this person's own copy.
  if (response.status === 409) return stripId;
  if (!response.ok) throw new StripRequestError(response.status);
  return ((await response.json()) as { stripId: string }).stripId;
}

/** Changes a saved strip. True when saved. */
export async function saveStripDoc(stripId: string, doc: StripDoc): Promise<boolean> {
  const response = await fetch(`/api/strips/${stripId}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ canvasJson: doc }),
    // Lets the last save finish while the page is closing.
    keepalive: true,
  });
  return response.ok;
}

/** Deletes one's own copy. */
export async function deleteStrip(stripId: string): Promise<boolean> {
  const response = await fetch(`/api/strips/${stripId}`, { method: "DELETE" }).catch(() => null);
  return response?.ok ?? false;
}
