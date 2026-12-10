import type { StripDoc } from "@/modules/strip";

export type SavedStrip = {
  id: string;
  doc: StripDoc;
  /** By `shots.id`. */
  shotUrls: Record<string, string>;
  /** Of strips with the whole group in a slot, by `shots.id`. */
  maskUrls: Record<string, string>;
  assetUrls: Record<string, string>;
};

/** One of the caller's saved strips, with full-size shots. Null if there is no such strip. */
export async function loadSavedStrip(
  stripId: string,
  signal: AbortSignal,
): Promise<SavedStrip | null> {
  const query = new URLSearchParams({ stripId, size: "full" });
  const response = await fetch(`/api/strips?${query}`, { signal });
  if (response.status === 400) return null;
  if (!response.ok) throw new Error(`Strip request failed (${response.status})`);
  const { strips } = (await response.json()) as { strips: Partial<SavedStrip>[] };
  const strip = strips[0];
  if (!strip?.id || !strip.doc?.slots) return null;
  return strip as SavedStrip;
}

/** True when saved. */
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
