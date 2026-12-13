"use client";

import { Copy, Share2, UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  Button,
  SeatDots,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/core/ui";
import { RoomQrCode } from "../qr-code-svg";
import { formatRoomPinDisplay } from "../logic/join-input";
import { useRoom } from "../state/room-provider";
import { ROOM_BAR_BUTTON, ROOM_BAR_LABEL } from "./room-bar";
import { useInvite } from "../state/use-invite";

function ShareButton() {
  const { canShare, share } = useInvite();
  const t = useTranslations("room.shareButton");
  return (
    <Button type="button" size="lg" data-slot="share-link" onClick={() => void share()}>
      {canShare ? <Share2 aria-hidden="true" /> : <Copy aria-hidden="true" />}
      {canShare ? t("shareLink") : t("copyLink")}
    </Button>
  );
}

/** Only rendered while the dialog is open, so `window` is there. */
function Invitation() {
  const { info } = useRoom();
  const { link, copyPin } = useInvite();
  const t = useTranslations("room.invitation");
  return (
    <div className="flex flex-col items-stretch gap-4">
      <ShareButton />
      <div className="flex items-center justify-between gap-2 rounded-xl bg-secondary py-2 pr-2 pl-4">
        <p>
          <span className="text-sm">{t("pinLabel")}</span>{" "}
          <span className="font-display text-2xl tracking-widest tabular-nums">
            {formatRoomPinDisplay(info.pin)}
          </span>
        </p>
        <Button type="button" size="sm" variant="outline" onClick={() => void copyPin()}>
          {t("copyPin")}
        </Button>
      </div>
      <details>
        <summary className="flex min-h-11 cursor-pointer items-center font-medium text-primary">
          {t("qrSummary")}
        </summary>
        <div className="flex justify-center pt-2">
          <RoomQrCode value={link()} />
        </div>
      </details>
    </div>
  );
}

/** The seat next to a host who is still alone. */
export function InviteSeat() {
  const { info } = useRoom();
  const { copyPin } = useInvite();
  const t = useTranslations("room.inviteSeat");
  return (
    <section
      data-slot="invite-seat"
      className="flex flex-col items-center justify-center gap-3 rounded-[14px] border-2 border-dashed border-mango-deep bg-mango-soft p-4 text-center text-mango-ink sm:aspect-4/3"
    >
      <SeatDots taken={info.members.length} />
      <h2 className="font-display text-xl">{t("title")}</h2>
      <ShareButton />
      <p className="text-sm">
        {t("orSendPin")}{" "}
        <button
          type="button"
          className="min-h-11 rounded-lg px-1 font-display text-lg tracking-widest tabular-nums underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={t("copyPinAria", { pin: formatRoomPinDisplay(info.pin) })}
          onClick={() => void copyPin()}
        >
          {formatRoomPinDisplay(info.pin)}
        </button>
      </p>
    </section>
  );
}

export function InviteDialog() {
  const t = useTranslations("room.inviteDialog");
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          data-slot="invite"
          className={ROOM_BAR_BUTTON}
        >
          <UserPlus aria-hidden="true" />
          <span className={ROOM_BAR_LABEL}>{t("trigger")}</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        <Invitation />
      </DialogContent>
    </Dialog>
  );
}
