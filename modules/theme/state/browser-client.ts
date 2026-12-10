import { createSupabaseBrowserAuthClient } from "@/core/adapters";

export const browserClient = () =>
  createSupabaseBrowserAuthClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
  );
