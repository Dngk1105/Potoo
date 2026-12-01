import { createSupabaseAuth, createSupabaseBrowserAuthClient } from "@/core/adapters";
import type { AuthPort } from "@/core/contracts";

let cachedRoomBrowserAuthPort: AuthPort | null = null;

/** Checks whether public Supabase auth env vars are present in the client runtime. */
export function hasPublicSupabaseConfig(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}

/**
 * Lazily constructs a browser AuthPort through core/adapters.
 * Returns null when running locally/offline without Supabase env vars.
 */
export function getRoomBrowserAuthPort(): AuthPort | null {
  if (cachedRoomBrowserAuthPort) {
    return cachedRoomBrowserAuthPort;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    return null;
  }

  cachedRoomBrowserAuthPort = createSupabaseAuth(createSupabaseBrowserAuthClient(url, key));
  return cachedRoomBrowserAuthPort;
}
