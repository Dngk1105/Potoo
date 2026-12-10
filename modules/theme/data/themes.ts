import type { SupabaseClient } from "@supabase/supabase-js";
import type { Theme } from "../logic/theme";

/** Themes a host may choose. Throws if it fails. */
export async function fetchThemes(client: SupabaseClient): Promise<Theme[]> {
  const { data, error } = await client
    .from("assets")
    .select("id,name,manifest")
    .eq("kind", "theme")
    .is("deleted_at", null)
    .order("created_at")
    .order("id");
  if (error) throw error;
  return data as Theme[];
}
