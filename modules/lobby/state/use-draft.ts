"use client";

import * as React from "react";
import { roomClient, useRoom } from "@/modules/room";
import { fitDraft, swapSlots, swapTurns, type StripDoc } from "@/modules/strip";
import {
  overlayUrlIn,
  useFrames,
  useTheme,
  withCaption,
  withTheme,
  type Frame,
} from "@/modules/theme";
import { toast } from "@/core/ui";

export type Draft = {
  /** Null while loading or when the host has not chosen one. */
  frame: Frame | null;
  /** Null also when the frame does not suit the people in the room. */
  doc: StripDoc | null;
  saving: boolean;
  /** Not known yet whether the frame suits. */
  loading: boolean;
  /** Where to find the picture of the frame. */
  assetUrl: (path: string) => string | null;
  /** Host only. */
  swap: (a: number, b: number) => Promise<void>;
  /** Host only. Saves `next`; everyone else sees it at once. False when it could not. */
  put: (next: StripDoc) => Promise<boolean>;
  /** Make the server hold exactly `doc`. False when it could not. */
  save: () => Promise<boolean>;
};

/** The strip about to be taken. Everyone computes the same one; only the host saves it. */
export function useDraft(): Draft {
  const { info, connection } = useRoom();
  const { frames, retry } = useFrames();
  const [saving, setSaving] = React.useState(false);
  const { frameId, members, mode, stripDraft, name } = info;
  const [day] = React.useState(() => new Date().toLocaleDateString("vi-VN"));
  const frame = frames?.find(({ id }) => id === frameId) ?? null;

  // The host may have chosen a frame added after this list was loaded.
  const missing = frames !== null && frameId !== null && frame === null;
  const reload = React.useEffectEvent(retry);
  React.useEffect(() => {
    if (missing) reload();
  }, [missing]);

  const { theme, loading } = useTheme();
  const doc = React.useMemo(() => {
    if (!frame || loading) return null;
    const people = members.map(({ userId }) => userId);
    const fitted = fitDraft(stripDraft, frame.manifest, people, mode);
    if (!fitted || stripDraft) return fitted;
    return theme ? withTheme(fitted, theme.manifest, name) : withCaption(fitted, name, day);
  }, [frame, stripDraft, members, mode, theme, loading, name, day]);

  async function put(next: StripDoc): Promise<boolean> {
    setSaving(true);
    const result = await roomClient.patch(info.id, { stripDraft: next });
    if (result.ok) await connection.roomChanged();
    else toast({ title: result.message, variant: "destructive" });
    setSaving(false);
    return result.ok;
  }

  return {
    frame,
    doc,
    saving,
    loading,
    assetUrl: overlayUrlIn(frames),
    put,
    swap: async (a, b) => {
      if (doc && a !== b) await put((doc.mode === "turns" ? swapTurns : swapSlots)(doc, a, b));
    },
    save: async () => {
      if (!doc) return false;
      return doc === stripDraft || put(doc);
    },
  };
}
