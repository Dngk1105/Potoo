import type { Db } from "@/core/db";
import type { FrameManifest } from "@/core/contracts";

export type Frame = {
  id: string;
  name: string;
  manifest: FrameManifest;
  /** Address of `manifest.overlay`; null when the frame has none. */
  overlayUrl: string | null;
  /** False for a frame that only shows because a room or session of the user has it. */
  canChoose: boolean;
  /** Not somebody's own upload. */
  isPublic: boolean;
};

type Row = Pick<Frame, "id" | "name" | "manifest"> & {
  owner_id: string | null;
  visibility: string;
};

// As long as a room is likely to stay open.
const URL_SECONDS = 12 * 60 * 60;

/** A file in public/, as opposed to one in storage. */
const isOfApp = (path: string) => path.startsWith("/");

async function signOverlays(client: Db, rows: readonly Row[]) {
  const paths = rows
    .map(({ manifest }) => manifest.overlay)
    .filter((path) => path && !isOfApp(path));
  if (!paths.length) return new Map<string, string>();
  const { data } = await client.storage.from("media").createSignedUrls(paths, URL_SECONDS);
  return new Map(
    data?.flatMap(({ path, signedUrl }) => (path && signedUrl ? [[path, signedUrl]] : [])),
  );
}

/** Frames the signed-in user may see (RLS decides), fewest slots first. Throws if it fails. */
export async function fetchFrames(client: Db): Promise<Frame[]> {
  const [{ data, error }, auth] = await Promise.all([
    client
      .from("assets")
      .select("id,name,manifest,owner_id,visibility")
      .eq("kind", "frame")
      .is("deleted_at", null)
      .order("created_at")
      .order("id"),
    client.auth.getSession(),
  ]);
  if (error) throw error;
  const rows = (data as Row[])
    .filter(({ manifest }) => Array.isArray(manifest.slots) && manifest.slots.length > 0)
    .sort((a, b) => a.manifest.slots.length - b.manifest.slots.length);
  const urls = await signOverlays(client, rows);
  const me = auth.data.session?.user.id;
  return rows.map(({ id, name, manifest, owner_id, visibility }) => ({
    id,
    name,
    manifest,
    overlayUrl: isOfApp(manifest.overlay) ? manifest.overlay : (urls.get(manifest.overlay) ?? null),
    isPublic: visibility === "public",
    canChoose: visibility === "public" || owner_id === me,
  }));
}

/** Takes one's own upload off the list. Strips and rooms that have it keep it. False if it fails. */
export async function removeFrame(client: Db, id: string): Promise<boolean> {
  const { data, error } = await client
    .from("assets")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .select("id");
  return !error && data.length === 1;
}
