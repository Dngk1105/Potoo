"use client";

import * as React from "react";
import { Button, toast } from "@/core/ui";
import { roomClient, useRoom } from "@/modules/room";
import { useFrames, useTheme, type Frame } from "@/modules/theme";
import { framesFor, suggestFrame } from "../logic/frames";

/** The frame does not suit the people in the room. The host gets a button for a frame that does. */
export function FrameMismatch({ frame }: { frame: Frame }) {
  const { info, isHost, connection } = useRoom();
  const { frames } = useFrames();
  const { themes } = useTheme();
  const [busy, setBusy] = React.useState(false);
  const theme = themes?.find(({ id }) => id === info.themeId) ?? null;
  const suggestion =
    isHost && frames
      ? suggestFrame(framesFor(frames, theme, themes ?? []), frame, info.members.length, info.mode)
      : null;

  async function change(next: Frame) {
    setBusy(true);
    const result = await roomClient.patch(info.id, { frameId: next.id });
    if (result.ok) await connection.roomChanged();
    else toast({ title: result.message, variant: "destructive" });
    setBusy(false);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <p role="alert" data-slot="frame-mismatch" className="text-sm text-destructive">
        Frame {frame.manifest.slots.length} slot không chia đều cho {info.members.length} người.{" "}
        {isHost ? "Đổi frame khác để chụp." : "Chờ host đổi frame."}
      </p>
      {suggestion ? (
        <Button
          type="button"
          size="sm"
          disabled={busy}
          data-slot="suggest-frame"
          onClick={() => void change(suggestion)}
        >
          Dùng frame {suggestion.manifest.slots.length} slot
        </Button>
      ) : null}
    </div>
  );
}
