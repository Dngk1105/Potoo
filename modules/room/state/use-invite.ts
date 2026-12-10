"use client";

import * as React from "react";
import { toast } from "@/core/ui";
import { useRoom } from "./room-provider";

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast({ title: `Đã sao chép ${what}` });
  } catch {
    toast({ title: `Chưa sao chép được ${what}`, description: text, variant: "destructive" });
  }
}

const neverChanges = () => () => {};
const canShareLinks = () =>
  typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches;

/** Ways to get friends into the room. `share` opens the phone's own sheet, or copies the link. */
export function useInvite() {
  const { info } = useRoom();
  const canShare = React.useSyncExternalStore(neverChanges, canShareLinks, () => false);
  const link = () => `${window.location.origin}/room/${info.id}`;
  const copyLink = () => copy(link(), "link");

  async function share() {
    if (!canShare) return copyLink();
    try {
      await navigator.share({
        title: "Phô tô bút",
        text: `Vào chụp photobooth với mình. PIN ${info.pin}`,
        url: link(),
      });
    } catch (error) {
      if ((error as Error).name !== "AbortError") await copyLink();
    }
  }
  return { canShare, link, share, copyLink, copyPin: () => copy(info.pin, "mã PIN") };
}
