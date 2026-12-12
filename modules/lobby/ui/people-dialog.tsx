"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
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

function Person({ member, inline }: { member: RoomMember; inline: boolean }) {
  const t = useTranslations("lobby.person");
  const commands: Record<Command, { label: string; question: (name: string) => string }> = {
    host: {
      label: t("commandHost"),
      question: (name) => t("questionHost", { name }),
    },
    kick: {
      label: t("commandKick"),
      question: (name) => t("questionKick", { name }),
    },
    block: {
      label: t("commandBlock"),
      question: (name) => t("questionBlock", { name }),
    },
  };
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
    <li
      data-slot={inline ? "person-inline" : "person"}
      className="flex flex-col gap-2 border-t border-border py-3"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">
          {member.name}
          {member.userId === userId ? t("you") : ""}
        </span>
        {member.userId === info.hostId ? (
          <Badge variant="outline">
            <Crown aria-hidden="true" className="size-3" /> {t("host")}
          </Badge>
        ) : null}
        <Badge variant={ready ? "default" : "secondary"}>{label}</Badge>
      </div>
      {manageable && !asking ? (
        <div className="flex flex-wrap gap-2">
          {(Object.keys(commands) as Command[]).map((command) => (
            <Button
              key={command}
              type="button"
              size="sm"
              variant={command === "block" ? "ghost" : "outline"}
              className={cn(command === "block" && "ml-auto text-destructive")}
              onClick={() => setAsking(command)}
            >
              {commands[command].label}
            </Button>
          ))}
        </div>
      ) : null}
      {manageable && asking ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm">{commands[asking].question(member.name)}</span>
          <Button
            type="button"
            size="sm"
            variant={asking === "block" ? "destructive" : "default"}
            disabled={busy}
            onClick={() => void run(asking)}
          >
            {t("confirm")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={() => setAsking(null)}
          >
            {t("cancel")}
          </Button>
        </div>
      ) : null}
    </li>
  );
}

/**
 * The people with their host commands. The dialog keeps the `person` slot; the inline list shown
 * at the same time uses its own slot, so one selector never matches two rows of the same person.
 */
export function PeopleList({ inline = false }: { inline?: boolean }) {
  const { info } = useRoom();
  return (
    <ul>
      {info.members.map((member) => (
        <Person key={member.userId} member={member} inline={inline} />
      ))}
    </ul>
  );
}

export function PeopleDialog() {
  const t = useTranslations("lobby.peopleDialog");
  const { info } = useRoom();
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="outline" className={ROOM_BAR_BUTTON}>
          <Users aria-hidden="true" />
          <span className={ROOM_BAR_LABEL}>{t("count", { count: info.members.length })}</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("maxPeople")}</DialogDescription>
        </DialogHeader>
        <PeopleList />
      </DialogContent>
    </Dialog>
  );
}
