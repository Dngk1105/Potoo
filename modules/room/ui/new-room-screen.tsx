"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  cn,
} from "@/core/ui";
import { roomClient } from "../data/room-client";
import {
  COUNTDOWN_OPTIONS,
  DEFAULT_SETTINGS,
  MAX_SESSIONS_OPTIONS,
  type RoomSettings,
} from "../logic/settings";
import { parseRoomJoinInput } from "../logic/join-input";

function Choice<T>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-foreground">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => (
          <Button
            key={option.label}
            type="button"
            size="sm"
            variant="outline"
            className={cn(
              "min-h-11 min-w-11 rounded-full border-2 border-border-control",
              option.value === value && "border-primary bg-accent text-accent-foreground",
            )}
            aria-pressed={option.value === value}
            data-burst="pop"
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </Button>
        ))}
      </div>
    </fieldset>
  );
}

function FormError({ children }: { children: string | null }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-sm text-destructive">
      {children}
    </p>
  );
}

const ASK_AGAIN_MS = 5_000;

/** In line for a room. Keeps asking until there is a place. */
function RoomQueue({
  position,
  ask,
  onCancel,
}: {
  position: number;
  ask: () => Promise<void>;
  onCancel: () => void;
}) {
  const t = useTranslations("room.roomQueue");
  const askAgain = React.useEffectEvent(ask);
  React.useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let left = false;
    const next = () => {
      if (!left) timer = setTimeout(() => void askAgain().then(next), ASK_AGAIN_MS);
    };
    next();
    return () => {
      left = true;
      clearTimeout(timer);
    };
  }, []);
  return (
    <Card data-slot="room-queue">
      <CardHeader>
        <CardTitle as="h2" className="text-xl">
          {t("title")}
        </CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p role="status" className="font-display text-3xl font-bold">
          {t("position", { position: String(position) })}
        </p>
        <Button type="button" variant="outline" onClick={onCancel}>
          {t("cancel")}
        </Button>
      </CardContent>
    </Card>
  );
}

function CreateRoom({ onOpen }: { onOpen: (roomId: string) => void }) {
  const [name, setName] = React.useState("");
  const t = useTranslations("room.createRoom");
  const [settings, setSettings] = React.useState<RoomSettings>(DEFAULT_SETTINGS);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const change = (part: Partial<RoomSettings>) => setSettings((all) => ({ ...all, ...part }));

  const [position, setPosition] = React.useState<number | null>(null);
  // An answer that arrives after giving up the place must not open a room.
  const waiting = React.useRef(false);

  async function ask() {
    const result = await roomClient.create({ name: name.trim(), settings });
    if (!waiting.current) return;
    if (!result.ok) {
      setError(result.message);
      // While in line, a failed try is not the end: the next one comes soon.
      return;
    }
    setError(null);
    if ("roomId" in result.data) {
      waiting.current = false;
      onOpen(result.data.roomId);
    } else setPosition(result.data.position);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    waiting.current = true;
    setBusy(true);
    await ask();
    setBusy(false);
  }

  if (position !== null)
    return (
      <RoomQueue
        position={position}
        ask={ask}
        onCancel={() => {
          waiting.current = false;
          setPosition(null);
        }}
      />
    );

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2" className="text-xl">
          {t("title")}
        </CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
          <div className="space-y-1.5">
            <label htmlFor="room-name" className="block text-sm font-medium text-foreground">
              {t("nameLabel")}
            </label>
            <Input
              id="room-name"
              maxLength={60}
              placeholder={t("namePlaceholder")}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <details className="rounded-xl border border-border px-4 open:pb-4">
            <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">
              {t("options")}
            </summary>
            <div className="flex flex-col gap-4">
              <Choice
                label={t("joinsLabel")}
                value={settings.approveJoins}
                onChange={(approveJoins) => change({ approveJoins })}
                options={[
                  { value: false, label: t("joinsDirect") },
                  { value: true, label: t("joinsApproval") },
                ]}
              />
              <Choice
                label={t("countdownLabel")}
                value={settings.countdownSeconds}
                onChange={(countdownSeconds) => change({ countdownSeconds })}
                options={COUNTDOWN_OPTIONS.map((value) => ({
                  value,
                  label: t("countdownOption", { seconds: String(value) }),
                }))}
              />
              <Choice
                label={t("maxSessionsLabel")}
                value={settings.maxSessions}
                onChange={(maxSessions) => change({ maxSessions })}
                options={MAX_SESSIONS_OPTIONS.map((value) => ({
                  value,
                  label: value === null ? t("unlimited") : String(value),
                }))}
              />
            </div>
          </details>
          <FormError>{error}</FormError>
          <Button type="submit" size="lg" disabled={busy} data-slot="create-room">
            {busy ? t("creating") : t("submit")}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function FindRoom({ onOpen }: { onOpen: (roomId: string) => void }) {
  const [input, setInput] = React.useState("");
  const t = useTranslations("room.findRoom");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = parseRoomJoinInput(input);
    if (!parsed.ok) {
      setError(parsed.message);
      return;
    }
    if (parsed.payload.kind === "roomId") {
      onOpen(parsed.payload.roomId);
      return;
    }
    setBusy(true);
    const result = await roomClient.peek({ pin: parsed.payload.pin });
    setBusy(false);
    if (result.ok) onOpen(result.data.roomId);
    else setError(result.message);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2" className="text-xl">
          {t("title")}
        </CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
          <div className="space-y-1.5">
            <label htmlFor="room-pin" className="block text-sm font-medium text-foreground">
              {t("label")}
            </label>
            <Input
              id="room-pin"
              autoComplete="off"
              inputMode="numeric"
              className="min-h-14 text-center font-display text-2xl tracking-widest placeholder:font-sans placeholder:text-base placeholder:tracking-normal sm:text-2xl"
              placeholder={t("placeholder")}
              aria-invalid={Boolean(error)}
              value={input}
              onChange={(event) => setInput(event.target.value)}
            />
          </div>
          <FormError>{error}</FormError>
          <Button type="submit" size="lg" variant="outline" disabled={busy} data-slot="find-room">
            {busy ? t("searching") : t("submit")}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function NewRoomScreen() {
  const router = useRouter();
  const t = useTranslations("room.newRoomScreen");
  const open = (roomId: string) => router.push(`/room/${roomId}`);
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
      <h1 className="mb-6 font-display text-3xl sm:text-5xl">{t("heading")}</h1>
      <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-2">
        <CreateRoom onOpen={open} />
        <FindRoom onOpen={open} />
      </div>
    </main>
  );
}
