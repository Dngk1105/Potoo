"use client";

import * as React from "react";
import { Crown, Users } from "lucide-react";
import {
  Badge,
  Button,
  cn,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  toast,
} from "@/core/ui";
import {
  ROOM_BAR_BUTTON,
  ROOM_BAR_LABEL,
  roomClient,
  useParticipantLabel,
  useRoom,
  type RoomMember,
} from "@/modules/room";

type Command = "kick" | "block" | "host";

const COMMANDS: Record<Command, { label: string; question: (name: string) => string }> = {
  host: { label: "Giao host", question: (name) => `Giao host cho ${name}?` },
  kick: {
    label: "Cho ra khỏi room",
    question: (name) => `Cho ${name} ra khỏi room? Người này vẫn vào lại được.`,
  },
  block: {
    label: "Chặn",
    question: (name) => `Chặn ${name}? Người này không vào lại được nữa.`,
  },
};

function Person({ member }: { member: RoomMember }) {
  const { info, isHost, userId, connection } = useRoom();
  const { ready, label } = useParticipantLabel(member.userId);
  const [asking, setAsking] = React.useState<Command | null>(null);
  const [busy, setBusy] = React.useState(false);
  const manageable = isHost && member.userId !== userId;

  async function run(command: Command) {
    setBusy(true);
    const result = await roomClient.command(info.id, command, member.userId);
    if (!result.ok) toast({ title: result.message, variant: "destructive" });
    await connection.roomChanged();
    setBusy(false);
    setAsking(null);
  }

  return (
    <li data-slot="person" className="flex flex-col gap-2 border-t border-border py-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">
          {member.name}
          {member.userId === userId ? " (bạn)" : ""}
        </span>
        {member.userId === info.hostId ? (
          <Badge variant="outline">
            <Crown aria-hidden="true" className="size-3" /> Host
          </Badge>
        ) : null}
        <Badge variant={ready ? "default" : "secondary"}>{label}</Badge>
      </div>
      {manageable && !asking ? (
        <div className="flex flex-wrap gap-2">
          {(Object.keys(COMMANDS) as Command[]).map((command) => (
            <Button
              key={command}
              type="button"
              size="sm"
              variant={command === "block" ? "ghost" : "outline"}
              className={cn(command === "block" && "ml-auto text-destructive")}
              onClick={() => setAsking(command)}
            >
              {COMMANDS[command].label}
            </Button>
          ))}
        </div>
      ) : null}
      {manageable && asking ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm">{COMMANDS[asking].question(member.name)}</span>
          <Button
            type="button"
            size="sm"
            variant={asking === "block" ? "destructive" : "default"}
            disabled={busy}
            onClick={() => void run(asking)}
          >
            Đồng ý
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={() => setAsking(null)}
          >
            Thôi
          </Button>
        </div>
      ) : null}
    </li>
  );
}

export function PeopleDialog() {
  const { info } = useRoom();
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="outline" className={ROOM_BAR_BUTTON}>
          <Users aria-hidden="true" />
          <span className={ROOM_BAR_LABEL}>{info.members.length} người</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Người trong room</DialogTitle>
          <DialogDescription>Tối đa 4 người.</DialogDescription>
        </DialogHeader>
        <ul>
          {info.members.map((member) => (
            <Person key={member.userId} member={member} />
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
