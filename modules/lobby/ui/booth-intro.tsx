"use client";

import * as React from "react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/core/ui";
import { useRoom } from "@/modules/room";
import { FrameThumbnail, useFrames, useTheme } from "@/modules/theme";

export const MODE_LABELS = {
  "per-person": "Mỗi người một slot",
  turns: "Mỗi người một slot, chụp lần lượt",
  shared: "Chung một slot",
} as const;

function IntroFrame({ frameId }: { frameId: string }) {
  const { frames } = useFrames();
  const frame = frames?.find(({ id }) => id === frameId);
  if (!frame) return null;
  return (
    <figure className="flex flex-col items-center gap-2">
      <FrameThumbnail manifest={frame.manifest} overlayUrl={frame.overlayUrl} className="h-48" />
      <figcaption className="text-sm text-muted-foreground">
        Frame {frame.name}, {frame.manifest.slots.length} slot
      </figcaption>
    </figure>
  );
}

/** Shows members what the booth is, on entering and again every time the host changes it. */
export function BoothIntro() {
  const { info, isHost } = useRoom();
  const [seenVersion, setSeenVersion] = React.useState<number | null>(null);
  const open = !isHost && info.frameId !== null && seenVersion !== info.boothVersion;
  const { theme } = useTheme();
  const changed = seenVersion !== null;
  const close = () => setSeenVersion(info.boothVersion);

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? undefined : close())}>
      <DialogContent className="sm:max-w-md" data-slot="booth-intro">
        <DialogHeader>
          <DialogTitle>{changed ? "Host vừa đổi booth" : "Booth của room"}</DialogTitle>
          <DialogDescription>
            {changed
              ? `${MODE_LABELS[info.mode]}. Mọi người cần bấm READY lại.`
              : `${MODE_LABELS[info.mode]}. Mọi người cùng READY thì host bắt đầu chụp.`}
          </DialogDescription>
        </DialogHeader>
        {theme ? (
          <div data-slot="booth-intro-theme" className="text-center">
            <p className="font-display text-2xl font-bold">{theme.name}</p>
            <p className="text-sm text-muted-foreground">{theme.manifest.pitch}</p>
          </div>
        ) : null}
        {info.frameId ? <IntroFrame frameId={info.frameId} /> : null}
        <Button type="button" onClick={close}>
          Đã hiểu
        </Button>
      </DialogContent>
    </Dialog>
  );
}
