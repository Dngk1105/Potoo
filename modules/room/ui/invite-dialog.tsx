"use client";

import { UserPlus } from "lucide-react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  toast,
} from "@/core/ui";
import { RoomQrCode } from "../qr-code-svg";
import { formatRoomPinDisplay } from "../logic/join-input";
import { useRoom } from "../state/room-provider";

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast({ title: `Đã copy ${what}` });
  } catch {
    toast({ title: `Chưa copy được ${what}`, description: text, variant: "destructive" });
  }
}

/** Only rendered while the dialog is open, so `window` is there. */
function Invitation({ roomId, pin }: { roomId: string; pin: string }) {
  const link = `${window.location.origin}/room/${roomId}`;
  return (
    <div className="flex flex-col items-center gap-4">
      <RoomQrCode value={link} />
      <p className="font-display text-4xl tracking-widest tabular-nums">
        {formatRoomPinDisplay(pin)}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button type="button" variant="outline" onClick={() => void copy(pin, "mã PIN")}>
          Copy PIN
        </Button>
        <Button type="button" onClick={() => void copy(link, "link")}>
          Copy link
        </Button>
      </div>
    </div>
  );
}

export function InviteDialog() {
  const { info } = useRoom();
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" data-slot="invite">
          <UserPlus aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">Mời bạn</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Mời bạn vào room</DialogTitle>
          <DialogDescription>Quét mã QR, mở link, hoặc nhập mã PIN.</DialogDescription>
        </DialogHeader>
        <Invitation roomId={info.id} pin={info.pin} />
      </DialogContent>
    </Dialog>
  );
}
