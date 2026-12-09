import type { SupabaseClient } from "@supabase/supabase-js";
import type { FrameManifest } from "@/core/contracts";

export type Frame = { id: string; name: string; manifest: FrameManifest };

/** Frames the signed-in user may choose (RLS decides), fewest slots first. Throws if it fails. */
export async function fetchFrames(client: SupabaseClient): Promise<Frame[]> {
  const { data, error } = await client
    .from("assets")
    .select("id,name,manifest")
    .eq("kind", "frame")
    .is("deleted_at", null)
    .order("created_at")
    .order("id");
  if (error) throw error;
  return (data as Frame[])
    .filter((frame) => Array.isArray(frame.manifest.slots) && frame.manifest.slots.length > 0)
    .sort((a, b) => a.manifest.slots.length - b.manifest.slots.length);
}
