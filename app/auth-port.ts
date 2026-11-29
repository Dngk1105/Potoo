import { createSupabaseAuth, createSupabaseBrowserAuthClient } from "@/core/adapters";
import type { AuthPort } from "@/core/contracts";

let cachedBrowserAuthPort: AuthPort | null = null;

/**
 * Lazily creates the browser AuthPort singleton through core/adapters.
 * Returns null when public Supabase env vars are not configured.
 */
export function getBrowserAuthPort(): AuthPort | null {
  if (cachedBrowserAuthPort) {
    return cachedBrowserAuthPort;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    return null;
  }

  cachedBrowserAuthPort = createSupabaseAuth(createSupabaseBrowserAuthClient(url, key));
  return cachedBrowserAuthPort;
}
