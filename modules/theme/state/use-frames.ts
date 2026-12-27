"use client";

import * as React from "react";
import { fetchFrames, removeFrame, type Frame } from "../data/frames";
import { browserClient } from "./browser-client";

/** Null while loading. `failed` when the server did not answer; `retry` asks again. */
export function useFrames(): { frames: Frame[] | null; failed: boolean; retry: () => void } {
  const [frames, setFrames] = React.useState<Frame[] | null>(null);
  const [failed, setFailed] = React.useState(false);

  const load = React.useCallback(async () => {
    try {
      const loaded = await fetchFrames(browserClient());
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

/** Takes one's own upload off the list. */
export const deleteFrame = (id: string): Promise<boolean> => removeFrame(browserClient(), id);

/** Addresses of the pictures of frames, by storage path. */
export function overlayUrlIn(frames: readonly Frame[] | null) {
  return (path: string): string | null =>
    frames?.find(({ manifest }) => manifest.overlay === path)?.overlayUrl ?? null;
}

/** The same, for a screen that has no list of frames yet. */
export function useOverlayUrl(): (path: string) => string | null {
  return overlayUrlIn(useFrames().frames);
}
