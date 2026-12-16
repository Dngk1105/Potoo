"use client";

import { useTranslations } from "next-intl";
import * as React from "react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  toast,
} from "@/core/ui";
import { useRoom } from "@/modules/room";
import { FrameThumbnail, useFrames, useTheme } from "@/modules/theme";

function IntroFrame({ frameId }: { frameId: string }) {
  const t = useTranslations("lobby.introFrame");
  const { frames } = useFrames();
  const frame = frames?.find(({ id }) => id === frameId);
  if (!frame) return null;
  return (
    <figure className="flex flex-col items-center gap-2">
      <FrameThumbnail manifest={frame.manifest} overlayUrl={frame.overlayUrl} className="h-48" />
      <figcaption className="text-sm text-muted-foreground">
        {t("caption", { name: frame.name, slots: frame.manifest.slots.length })}
      </figcaption>
    </figure>
  );
}

/** Tells members when the host changes the booth under them. */
function useChangeNotice(names: string) {
  const t = useTranslations("lobby.boothIntro");
  const { info, isHost } = useRoom();
  const seen = React.useRef<number | null>(null);
  const tell = React.useEffectEvent(() =>
    toast({
      id: "booth-changed",
      title: t("changedTitle"),
      description: t("changedDescription", { names }),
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
  const t = useTranslations("lobby.boothIntro");
  const modeLabels = {
    "per-person": t("modePerPerson"),
    turns: t("modeTurns"),
    shared: t("modeShared"),
  } as const;
  const { info, isHost } = useRoom();
  const [seen, setSeen] = React.useState(false);
  const open = !isHost && info.frameId !== null && !seen;
  const { theme } = useTheme();
  const close = () => setSeen(true);
  useChangeNotice([theme?.name, modeLabels[info.mode]].filter(Boolean).join(", "));

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? undefined : close())}>
      <DialogContent className="sm:max-w-md" data-slot="booth-intro">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description", { mode: modeLabels[info.mode] })}</DialogDescription>
        </DialogHeader>
        {theme ? (
          <div data-slot="booth-intro-theme" className="text-center">
            <p className="font-display text-2xl font-bold">{theme.name}</p>
            <p className="text-sm text-muted-foreground">{theme.manifest.pitch}</p>
          </div>
        ) : null}
        {info.frameId ? <IntroFrame frameId={info.frameId} /> : null}
        <DialogFooter className="mt-2 flex-row justify-end">
          <Button type="button" variant="mint" onClick={close}>
            {t("understood")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
