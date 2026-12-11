"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { toast } from "@/core/ui";
import { useRoom } from "./room-provider";

async function copy(text: string, done: string, failed: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast({ title: done });
  } catch {
    toast({ title: failed, description: text, variant: "destructive" });
  }
}

const neverChanges = () => () => {};
const canShareLinks = () =>
  typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches;

/** Ways to get friends into the room. `share` opens the phone's own sheet, or copies the link. */
export function useInvite() {
  const t = useTranslations("room.invite");
  const { info } = useRoom();
  const canShare = React.useSyncExternalStore(neverChanges, canShareLinks, () => false);
  const link = () => `${window.location.origin}/room/${info.id}`;
  const copyLink = () => {
    const what = t("whatLink");
    return copy(link(), t("copied", { what }), t("copyFailed", { what }));
  };
  const copyPin = () => {
    const what = t("whatPin");
    return copy(info.pin, t("copied", { what }), t("copyFailed", { what }));
  };

  async function share() {
    if (!canShare) return copyLink();
    try {
      await navigator.share({
        title: t("shareTitle"),
        text: t("shareText", { pin: info.pin }),
        url: link(),
      });
    } catch (error) {
      if ((error as Error).name !== "AbortError") await copyLink();
    }
  }
  return { canShare, link, share, copyLink, copyPin };
}
