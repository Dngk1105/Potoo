"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Hourglass, ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Loading,
} from "@/core/ui";
import { roomClient, type RoomPreview, type RoomResult } from "../data/room-client";
import { useDevicePreview } from "../state/use-device-preview";
import { DevicePreview } from "./device-preview";

const POLL_MS = 3000;

type Refusal = "ended" | "blocked" | "full" | "locked";

/** Why someone cannot even try, or null. */
function refusalOf(room: RoomPreview): Refusal | null {
  if (room.status === "ended") return "ended";
  if (room.membership === "blocked") return "blocked";
  if (room.isFull) return "full";
  if (room.status !== "open") return "locked";
  return null;
}

/** The words for each refusal, read from the translations. */
function useRefusalText(): Record<Refusal, string> {
  const t = useTranslations("room.refusal");
  return {
    ended: t("ended"),
    blocked: t("blocked"),
    full: t("full"),
    locked: t("locked"),
  };
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 items-center justify-center px-4 py-8">
      {children}
    </main>
  );
}

function Refused({ reason, onRetry }: { reason: string; onRetry: () => void }) {
  const t = useTranslations("room.refused");
  return (
    <Centered>
      <Card className="w-full">
        <CardContent className="flex flex-col gap-4 pt-6">
          <h1 className="font-display text-2xl">{t("title")}</h1>
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border-2 border-destructive bg-accent p-4 text-accent-foreground"
          >
            <ShieldAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <p>{reason}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="mint" onClick={onRetry}>
              {t("retry")}
            </Button>
            <Button asChild variant="secondary">
              <Link href="/room">{t("enterOther")}</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </Centered>
  );
}

/** Asks again and again until the host answers. Asking also keeps the request in the host's list. */
function WaitingForHost({
  room,
  preview,
  onAdmitted,
  onRefused,
  onGiveUp,
}: {
  room: RoomPreview;
  /** Still on, so that the person sees themselves while they wait. */
  preview: ReturnType<typeof useDevicePreview>;
  onAdmitted: () => void;
  onRefused: (reason: string) => void;
  onGiveUp: () => void;
}) {
  const [offline, setOffline] = React.useState(false);
  const t = useTranslations("room.waitingForHost");
  const refusalText = useRefusalText();
  const answer = React.useEffectEvent((result: RoomResult<RoomPreview>) => {
    setOffline(!result.ok);
    if (!result.ok) return;
    const { membership } = result.data;
    if (membership === "member") return onAdmitted();
    const reason = refusalOf(result.data);
    if (reason) onRefused(refusalText[reason]);
    else if (membership !== "pending") onRefused(t("notAdmitted"));
  });
  React.useEffect(() => {
    let left = false;
    const timer = setInterval(() => {
      void roomClient.peek({ roomId: room.roomId }).then((result) => {
        if (!left) answer(result);
      });
    }, POLL_MS);
    return () => {
      left = true;
      clearInterval(timer);
    };
  }, [room.roomId]);

  return (
    <Centered>
      <Card className="w-full">
        <CardContent className="pt-6">
          <section data-slot="waiting-for-host" className="flex w-full flex-col gap-4">
            <div role="status" className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="flex size-11 shrink-0 count-halo items-center justify-center rounded-full border-2 border-mango-deep bg-mango-soft text-mango-ink motion-reduce:animate-none"
              >
                <Hourglass className="size-5" />
              </span>
              <div>
                <h1 className="font-display text-2xl">{t("title")}</h1>
                <p className="mt-1 text-muted-foreground">
                  {offline
                    ? t("offline")
                    : t("waiting", { host: room.hostName ?? t("hostFallback") })}
                </p>
              </div>
            </div>
            <DevicePreview preview={preview} />
            <Button type="button" variant="secondary" onClick={onGiveUp}>
              {t("giveUp")}
            </Button>
          </section>
        </CardContent>
      </Card>
    </Centered>
  );
}

function PrejoinForm({ room, media }: { room: RoomPreview; media: "real" | "mock" }) {
  const router = useRouter();
  const preview = useDevicePreview(media);
  const t = useTranslations("room.prejoinForm");
  const [name, setName] = React.useState(room.displayName);
  const [step, setStep] = React.useState<"form" | "joining" | "waiting">("form");
  const [error, setError] = React.useState<string | null>(null);

  const enter = () => {
    preview.handOver();
    router.push(`/room/${room.roomId}/lobby`);
  };

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setStep("joining");
    setError(null);
    const result = await roomClient.join(room.roomId, name.trim());
    if (!result.ok) {
      setStep("form");
      setError(result.message);
      return;
    }
    if (result.data.pending) setStep("waiting");
    else enter();
  }

  if (step === "waiting")
    return (
      <WaitingForHost
        room={room}
        preview={preview}
        onAdmitted={enter}
        onRefused={(reason) => {
          setStep("form");
          setError(reason);
        }}
        onGiveUp={() => setStep("form")}
      />
    );

  return (
    <Centered>
      <Card className="w-full" data-slot="prejoin">
        <CardHeader>
          <CardTitle as="h1" className="text-2xl">
            {room.name || t("fallbackTitle")}
          </CardTitle>
          <CardDescription>
            {room.hostName ? t("hostLine", { name: room.hostName }) : ""}
            {t("checkDevices")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
            <DevicePreview preview={preview} />
            <div className="space-y-1.5">
              <label htmlFor="prejoin-name" className="block text-sm font-medium text-foreground">
                {t("nameLabel")}
              </label>
              <Input
                id="prejoin-name"
                required
                maxLength={40}
                autoComplete="nickname"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </div>
            {error ? (
              <p
                role="alert"
                className="rounded-xl border-2 border-destructive bg-accent p-4 text-sm text-accent-foreground"
              >
                {error}
              </p>
            ) : null}
            <Button
              type="submit"
              size="lg"
              disabled={step === "joining" || !name.trim()}
              data-slot="prejoin-enter"
            >
              {step === "joining" ? t("joining") : t("enter")}
            </Button>
          </form>
        </CardContent>
      </Card>
    </Centered>
  );
}

/** The door of a room, and what an invite link opens: name, camera and mic, then in. */
export function PrejoinScreen({ roomId, media }: { roomId: string; media: "real" | "mock" }) {
  const t = useTranslations("room.prejoinScreen");
  const refusalText = useRefusalText();
  const [room, setRoom] = React.useState<RoomPreview | null>(null);
  const [refusal, setRefusal] = React.useState<Refusal | null>(null);
  const [message, setMessage] = React.useState<string | null>(null);
  // Coming back to this page shows the form afresh, with the room as it is by then.
  const [visit, setVisit] = React.useState(0);

  const load = React.useCallback(async () => {
    const result = await roomClient.peek({ roomId });
    setRoom(result.ok ? result.data : null);
    setRefusal(result.ok ? refusalOf(result.data) : null);
    setMessage(result.ok ? null : result.message);
    setVisit((count) => count + 1);
  }, [roomId]);
  React.useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  const error = refusal ? refusalText[refusal] : message;
  if (error) return <Refused reason={error} onRetry={() => void load()} />;
  if (!room)
    return (
      <Centered>
        <Loading label={t("loading")} />
      </Centered>
    );
  return <PrejoinForm key={visit} room={room} media={media} />;
}
