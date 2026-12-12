import type { Db } from "@/core/db";
import { readManifest, type Theme } from "../logic/theme";

/** Themes a host may choose. Throws if it fails. */
export async function fetchThemes(client: Db): Promise<Theme[]> {
  const { data, error } = await client
    .from("assets")
    .select("id,name,manifest")
    .eq("kind", "theme")
    .is("deleted_at", null)
    .order("created_at")
    .order("id");
  if (error) throw error;
  return data.map(({ id, name, manifest }) => ({ id, name, manifest: readManifest(manifest) }));
}
