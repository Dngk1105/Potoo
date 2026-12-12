"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/core/ui";
import { findFace, NO_LOOK } from "@/modules/effects";
import { isReady, useRoom } from "@/modules/room";
import { unlockSound } from "@/modules/theme";
import { againInviteText, againRequesters } from "../logic/again-invite";

/** Popup shown in the lobby when people in the booth pressed "Chụp lại". */
export function AgainInviteDialog() {
  const t = useTranslations("lobby.againInviteDialog");
  const { status, info, presence, devices, userId, connection, changeLook } = useRoom();
  const [dismissedKey, setDismissedKey] = React.useState<string | null>(null);
  const requesters = againRequesters(info.members, presence, info.boothVersion, userId);
  const key = `${info.boothVersion}:${requesters.map(({ userId: id }) => id).join(",")}`;
  const open =
    info.session === null &&
    !isReady(presence[userId], info.boothVersion) &&
    requesters.length > 0 &&
    dismissedKey !== key;

  async function measureFace() {
    const video = connection.video(userId);
    const anchor = video && (await findFace(video));
    const look = connection.getSnapshot().presence[userId]?.look ?? NO_LOOK;
    if (anchor) changeLook({ ...look, anchor });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && setDismissedKey(key)}>
      <DialogContent className="sm:max-w-md" data-slot="again-invite-dialog">
        <DialogHeader>
          <DialogTitle>{againInviteText(requesters.map(({ name }) => name))}</DialogTitle>
          <DialogDescription>
            {devices.camera === "on" ? t("descriptionReady") : t("descriptionNoCamera")}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            data-slot="again-invite-later"
            onClick={() => setDismissedKey(key)}
          >
            {t("later")}
          </Button>
          <Button
            type="button"
            data-slot="again-invite-ready"
            disabled={status !== "connected" || devices.camera !== "on" || !info.frameId}
            onClick={() => {
              void unlockSound();
              connection.setReady(true);
              void measureFace();
            }}
          >
            {t("ready")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
