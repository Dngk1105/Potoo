"use client";

import * as React from "react";
import { BOOTH_THEME_ASSET_ID, useBoothTheme } from "@/core/ui";
import { roomClient, useRoom } from "@/modules/room";
import { useFrames, useTheme } from "@/modules/theme";
import { defaultFrame, framesFor } from "../logic/frames";

/**
 * A new room has no frame. The host's machine picks one (and applies the booth theme chosen on the
 * home page when the room does not have one yet), so the host starts straight in the lobby.
 */
export function useDefaultFrame(): boolean {
  const { info, isHost, connection } = useRoom();
  const { frames, failed } = useFrames();
  const [refused, setRefused] = React.useState(false);
  const wanted = isHost && info.frameId === null;
  const { themes } = useTheme();
  const storedBoothTheme = useBoothTheme();

  const chosenTheme =
    info.themeId === null && storedBoothTheme !== "none" && themes
      ? (themes.find(({ id }) => id === BOOTH_THEME_ASSET_ID[storedBoothTheme]) ?? null)
      : null;

  // Without the themes there is no telling which frames are plain or belong to a theme.
  const matched = frames && themes && framesFor(frames, chosenTheme, themes);
  const candidateFrames =
    matched && matched.length === 0 && chosenTheme ? framesFor(frames, null, themes) : matched;
  const frame = candidateFrames && defaultFrame(candidateFrames, info.members.length, info.mode);

  const choose = React.useEffectEvent(async (frameId: string, themeId: string | null) => {
    const patch = themeId ? { frameId, themeId } : { frameId };
    const result = await roomClient.patch(info.id, patch);
    if (result.ok) await connection.roomChanged();
    else setRefused(true);
  });
  const frameId = frame?.id ?? null;
  const themeId = chosenTheme?.id ?? null;
  React.useEffect(() => {
    if (wanted && frameId) void Promise.resolve().then(() => choose(frameId, themeId));
  }, [wanted, frameId, themeId]);

  return wanted && (failed || refused || (candidateFrames !== null && frame === null));
}
