"use client";

import { Copy, Share2, UserPlus } from "lucide-react";
import {
  Button,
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
  return (
    <Button type="button" size="lg" data-slot="share-link" onClick={() => void share()}>
      {canShare ? <Share2 aria-hidden="true" /> : <Copy aria-hidden="true" />}
      {canShare ? "Gửi link mời" : "Sao chép link"}
    </Button>
  );
}

/** Only rendered while the dialog is open, so `window` is there. */
function Invitation() {
  const { info } = useRoom();
  const { link, copyPin } = useInvite();
  return (
    <div className="flex flex-col items-stretch gap-4">
      <ShareButton />
      <div className="flex items-center justify-between gap-2 rounded-xl bg-secondary py-2 pr-2 pl-4">
        <p>
          <span className="text-sm">Mã PIN</span>{" "}
          <span className="font-display text-2xl tracking-widest tabular-nums">
            {formatRoomPinDisplay(info.pin)}
          </span>
        </p>
        <Button type="button" size="sm" variant="outline" onClick={() => void copyPin()}>
          Sao chép PIN
        </Button>
      </div>
      <details>
        <summary className="flex min-h-11 cursor-pointer items-center font-medium text-primary">
          Bạn ngồi cạnh? Quét mã QR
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
  return (
    <section
      data-slot="invite-seat"
      className="flex flex-col items-center justify-center gap-3 rounded-2xl border-4 border-dashed border-border p-4 text-center sm:aspect-4/3"
    >
      <h2 className="font-display text-xl">Còn chỗ cho 3 người nữa</h2>
      <ShareButton />
      <p className="text-sm">
        hoặc gửi mã PIN{" "}
        <button
          type="button"
          className="min-h-11 rounded-lg px-1 font-display text-lg tracking-widest tabular-nums underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={`Sao chép mã PIN ${formatRoomPinDisplay(info.pin)}`}
          onClick={() => void copyPin()}
        >
          {formatRoomPinDisplay(info.pin)}
        </button>
      </p>
    </section>
  );
}

export function InviteDialog() {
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
          <span className={ROOM_BAR_LABEL}>Mời bạn</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Mời bạn vào room</DialogTitle>
          <DialogDescription>Gửi link vào nhóm chat, hoặc đọc mã PIN.</DialogDescription>
        </DialogHeader>
        <Invitation />
      </DialogContent>
    </Dialog>
  );
}
