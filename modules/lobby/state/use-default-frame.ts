"use client";

import * as React from "react";
import { roomClient, useRoom } from "@/modules/room";
import { useFrames, useTheme } from "@/modules/theme";
import { defaultFrame, framesFor } from "../logic/frames";

/**
 * A new room has no frame. The host's machine picks one, so that the host starts in the lobby with
 * their friends instead of in front of a list. True when it could not.
 */
export function useDefaultFrame(): boolean {
  const { info, isHost, connection } = useRoom();
  const { frames, failed } = useFrames();
  const [refused, setRefused] = React.useState(false);
  const wanted = isHost && info.frameId === null;
  const { themes } = useTheme();
  // Without the themes there is no telling which frames are plain.
  const plain = frames && themes && framesFor(frames, null, themes);
  const frame = plain && defaultFrame(plain, info.members.length, info.mode);

  const choose = React.useEffectEvent(async (frameId: string) => {
    const result = await roomClient.patch(info.id, { frameId });
    if (result.ok) await connection.roomChanged();
    else setRefused(true);
  });
  const frameId = frame?.id ?? null;
  React.useEffect(() => {
    if (wanted && frameId) void Promise.resolve(frameId).then(choose);
  }, [wanted, frameId]);

  return wanted && (failed || refused || (plain !== null && frame === null));
}
