"use client";

import * as React from "react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  toast,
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

/** Tells members when the host changes the booth under them. */
function useChangeNotice(names: string) {
  const { info, isHost } = useRoom();
  const seen = React.useRef<number | null>(null);
  const tell = React.useEffectEvent(() =>
    toast({
      id: "booth-changed",
      title: "Host vừa đổi booth",
      description: `${names}. Bấm READY lại nhé.`,
      variant: "accent",
      duration: 8000,
    }),
  );
  const version = info.frameId === null ? null : info.boothVersion;
  React.useEffect(() => {
    if (isHost || version === null) return;
    if (seen.current !== null && seen.current !== version) tell();
    seen.current = version;
  }, [isHost, version]);
}

/** Shows members what the booth is, once, when they come in. */
export function BoothIntro() {
  const { info, isHost } = useRoom();
  const [seen, setSeen] = React.useState(false);
  const open = !isHost && info.frameId !== null && !seen;
  const { theme } = useTheme();
  const close = () => setSeen(true);
  useChangeNotice([theme?.name, MODE_LABELS[info.mode]].filter(Boolean).join(", "));

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? undefined : close())}>
      <DialogContent className="sm:max-w-md" data-slot="booth-intro">
        <DialogHeader>
          <DialogTitle>Booth của room</DialogTitle>
          <DialogDescription>
            {MODE_LABELS[info.mode]}. Mọi người cùng READY thì host bắt đầu chụp.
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
