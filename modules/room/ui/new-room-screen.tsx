"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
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
            variant={option.value === value ? "default" : "outline"}
            aria-pressed={option.value === value}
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

function CreateRoom({ onOpen }: { onOpen: (roomId: string) => void }) {
  const [name, setName] = React.useState("");
  const [settings, setSettings] = React.useState<RoomSettings>(DEFAULT_SETTINGS);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const change = (part: Partial<RoomSettings>) => setSettings((all) => ({ ...all, ...part }));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await roomClient.create({ name: name.trim(), settings });
    setBusy(false);
    if (result.ok) onOpen(result.data.roomId);
    else setError(result.message);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Tạo room</CardTitle>
        <CardDescription>Tối đa 4 người. Bạn là host.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
          <div className="space-y-1.5">
            <label htmlFor="room-name" className="block text-sm font-medium text-foreground">
              Tên room
            </label>
            <Input
              id="room-name"
              maxLength={60}
              placeholder="In lên strip, có thể bỏ trống"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <Choice
            label="Người mới vào"
            value={settings.approveJoins}
            onChange={(approveJoins) => change({ approveJoins })}
            options={[
              { value: false, label: "Vào thẳng" },
              { value: true, label: "Chờ host duyệt" },
            ]}
          />
          <Choice
            label="Countdown"
            value={settings.countdownSeconds}
            onChange={(countdownSeconds) => change({ countdownSeconds })}
            options={COUNTDOWN_OPTIONS.map((value) => ({ value, label: `${value} giây` }))}
          />
          <Choice
            label="Số session tối đa"
            value={settings.maxSessions}
            onChange={(maxSessions) => change({ maxSessions })}
            options={MAX_SESSIONS_OPTIONS.map((value) => ({
              value,
              label: value === null ? "Không giới hạn" : String(value),
            }))}
          />
          <FormError>{error}</FormError>
          <Button type="submit" size="lg" disabled={busy} data-slot="create-room">
            {busy ? "Đang tạo…" : "Tạo room"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function FindRoom({ onOpen }: { onOpen: (roomId: string) => void }) {
  const [input, setInput] = React.useState("");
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
        <CardTitle className="text-xl">Vào room có sẵn</CardTitle>
        <CardDescription>Nhập mã PIN bạn bè gửi, hoặc dán link mời.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
          <div className="space-y-1.5">
            <label htmlFor="room-pin" className="block text-sm font-medium text-foreground">
              Mã PIN hoặc link
            </label>
            <Input
              id="room-pin"
              autoComplete="off"
              placeholder="482910"
              aria-invalid={Boolean(error)}
              value={input}
              onChange={(event) => setInput(event.target.value)}
            />
          </div>
          <FormError>{error}</FormError>
          <Button type="submit" size="lg" disabled={busy} data-slot="find-room">
            {busy ? "Đang tìm…" : "Tiếp tục"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function NewRoomScreen() {
  const router = useRouter();
  const open = (roomId: string) => router.push(`/room/${roomId}`);
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
      <h1 className="mb-6 font-display text-3xl font-bold tracking-tight">Chụp ảnh</h1>
      <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-2">
        <CreateRoom onOpen={open} />
        <FindRoom onOpen={open} />
      </div>
    </main>
  );
}
