// Generated DB types, and the Supabase client that knows them.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./types";

export type { Database, Json } from "./types";

/** A Supabase client that knows the tables, columns and functions of our database. */
export type Db = SupabaseClient<Database>;
