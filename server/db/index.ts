import "server-only";

import { createClient } from "@supabase/supabase-js";
import type { Database, Db, Json } from "@/core/db";

/**
 * The only place that makes a client with the secret key. It bypasses RLS: check authorization for
 * every operation before using it. Null when the server is not configured.
 */
export function createAdminClient(): Db | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) return null;
  return createClient<Database>(url, secret, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}

/** What our SQL functions answer with; the generated types only know that it is JSON. */
export type Answer = { [key: string]: Json | undefined; code?: string };

export function isAnswer(data: Json | undefined): data is Answer {
  return data !== null && typeof data === "object" && !Array.isArray(data);
}

/** For a SQL parameter that may be null: the generated types say it may not. */
export const nullable = <T>(value: T | null) => value as T;
