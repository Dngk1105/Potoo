"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  toast,
} from "@/core/ui";
import { roomClient, type RoomResult } from "../data/room-client";
import { ROOM_BAR_BUTTON, ROOM_BAR_LABEL } from "./room-bar";
import { useRoom } from "../state/room-provider";

/** Run one step; on failure say why. */
async function succeeded(step: Promise<RoomResult<unknown>>): Promise<boolean> {
  const result = await step;
  if (!result.ok) toast({ title: result.message, variant: "destructive" });
  return result.ok;
}

function useLeave() {
  const { info, connection } = useRoom();
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);

  async function run(steps: () => Promise<boolean>) {
    setBusy(true);
    if (await steps()) router.push("/room");
    else await connection.roomChanged();
    setBusy(false);
  }
  return {
    busy,
    leave: () => run(() => succeeded(roomClient.leave(info.id))),
    close: () => run(() => succeeded(roomClient.end(info.id))),
    handOver: (userId: string) =>
      run(
        async () =>
          (await succeeded(roomClient.command(info.id, "host", userId))) &&
          succeeded(roomClient.leave(info.id)),
      ),
  };
}

function MemberChoices() {
  const { busy, leave } = useLeave();
  return (
    <Button type="button" data-slot="confirm-leave" disabled={busy} onClick={() => void leave()}>
      Rời room
    </Button>
  );
}

function HostChoices() {
  const { info, userId, online } = useRoom();
  const { busy, handOver, close } = useLeave();
  const others = info.members.filter(
    (member) => member.userId !== userId && online.has(member.userId),
  );
  return (
    <div className="flex flex-col gap-2">
      {others.map((member) => (
        <Button
          key={member.userId}
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => void handOver(member.userId)}
        >
          Giao host cho {member.name} rồi rời
        </Button>
      ))}
      <Button
        type="button"
        variant="destructive"
        data-slot="close-room"
        disabled={busy}
        onClick={() => void close()}
      >
        Đóng room
      </Button>
      <p className="text-sm text-muted-foreground">
        Đóng room thì mọi người phải ra, strip chưa lưu chỉ còn 24 giờ trong Gallery.
      </p>
    </div>
  );
}

export function LeaveRoomButton() {
  const { info, isHost, userId } = useRoom();
  const inSession = info.session?.memberIds.includes(userId) ?? false;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          data-slot="leave-room"
          className={ROOM_BAR_BUTTON}
        >
          <LogOut aria-hidden="true" />
          <span className={ROOM_BAR_LABEL}>Rời room</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Rời room?</DialogTitle>
          <DialogDescription>
            {inSession
              ? "Session đang chụp sẽ bị huỷ, không có strip."
              : "Strip có mặt bạn vẫn ở Gallery. Room kết thúc quá 24 giờ thì strip chưa lưu bị xoá."}
          </DialogDescription>
        </DialogHeader>
        {isHost ? <HostChoices /> : <MemberChoices />}
        <DialogClose asChild>
          <Button type="button" variant="ghost">
            Ở lại
          </Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
