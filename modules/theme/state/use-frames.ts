"use client";

import * as React from "react";
import { createSupabaseBrowserAuthClient } from "@/core/adapters";
import { fetchFrames, type Frame } from "../data/frames";

/** Null while loading. `failed` when the server did not answer; `retry` asks again. */
export function useFrames(): { frames: Frame[] | null; failed: boolean; retry: () => void } {
  const [frames, setFrames] = React.useState<Frame[] | null>(null);
  const [failed, setFailed] = React.useState(false);

  const load = React.useCallback(async () => {
    try {
      const client = createSupabaseBrowserAuthClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
      );
      const loaded = await fetchFrames(client);
      setFrames(loaded);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  React.useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  return { frames, failed, retry: () => void load() };
}
