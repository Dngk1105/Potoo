"use client";

import * as React from "react";
import Image from "next/image";
import { Button, cn, toast } from "@/core/ui";
import { framesFor } from "../logic/frames";
import { MODE_LABELS } from "./booth-intro";
import { DeviceButtons, RoomHeader, roomClient, useRoom } from "@/modules/room";
import { isFrameValid, MAX_ROOM_MEMBERS, type StripMode } from "@/modules/strip";
import {
  FrameThumbnail,
  FrameUpload,
  useFrames,
  useTheme,
  type Frame,
  type Theme,
} from "@/modules/theme";

const MODES: readonly StripMode[] = ["per-person", "shared"];
/** Of "Mỗi người một slot": all at once, or one person at a time in the order of the slots. */
const SHOOT_WAYS: readonly { mode: StripMode; label: string }[] = [
  { mode: "per-person", label: "Cùng lúc" },
  { mode: "turns", label: "Lần lượt" },
];

/** How many people a frame suits, e.g. "1, 2, 4 người". */
function suits(slotCount: number, mode: StripMode): string {
  const counts = Array.from({ length: MAX_ROOM_MEMBERS }, (_, i) => i + 1);
  return `${counts.filter((n) => isFrameValid(slotCount, n, mode)).join(", ")} người`;
}

function FrameCard({
  frame,
  mode,
  selected,
  onSelect,
}: {
  frame: Frame;
  mode: StripMode;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      aria-pressed={selected}
      data-slot="frame-option"
      className={cn("h-auto flex-col gap-1.5 p-3", selected && "ring-4 ring-primary")}
      onClick={onSelect}
    >
      <FrameThumbnail
        manifest={frame.manifest}
        overlayUrl={frame.overlayUrl}
        className="size-auto h-32"
      />
      <span className="font-semibold">{frame.name}</span>
      <span className="text-xs text-muted-foreground">
        {suits(frame.manifest.slots.length, mode)}
      </span>
    </Button>
  );
}

type ThemeCardProps = { theme: Theme; selected: boolean; onSelect: () => void };

/** In its own colors. */
function ThemeCard({ theme, selected, onSelect }: ThemeCardProps) {
  const { colors, pitch, scenes } = theme.manifest;
  const picture = scenes[0]?.background;
  return (
    <button
      type="button"
      aria-pressed={selected}
      data-slot="theme-option"
      style={{ backgroundColor: colors.background, color: colors.foreground }}
      className={cn(
        "flex w-56 shrink-0 cursor-pointer flex-col overflow-hidden rounded-2xl border-4 border-sticker text-left text-sm shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring",
        selected && "ring-4 ring-primary",
      )}
      onClick={onSelect}
    >
      {picture ? (
        <Image
          unoptimized
          src={picture}
          alt=""
          width={224}
          height={112}
          className="h-28 w-full object-cover"
        />
      ) : null}
      <span className="px-3 pt-2 font-display text-lg">{theme.name}</span>
      <span className="px-3 pb-3">{pitch}</span>
    </button>
  );
}

/** The host picks what the booth is: theme, frame and mode. */
export function BoothSetup({ onDone }: { onDone: () => void }) {
  const { info, connection, devices, toggleDevice } = useRoom();
  const { frames, failed, retry } = useFrames();
  const [frameId, setFrameId] = React.useState(info.frameId);
  const { themes } = useTheme();
  const [themeId, setThemeId] = React.useState(info.themeId);
  const theme = themes?.find(({ id }) => id === themeId) ?? null;
  const choices = frames && framesFor(frames, theme, themes ?? []);

  function chooseTheme(next: Theme | null) {
    setThemeId(next?.id ?? null);
    // A frame of the theme left behind would look odd; the new theme's first one is a start.
    const isPlain = !themes?.some(({ manifest }) => manifest.frames.includes(frameId ?? ""));
    if (next) setFrameId(next.manifest.frames[0] ?? frameId);
    else if (!isPlain) setFrameId(null);
  }
  const [mode, setMode] = React.useState(info.mode);
  const [saving, setSaving] = React.useState(false);

  async function save() {
    if (!frameId) return;
    setSaving(true);
    const result = await roomClient.patch(info.id, { frameId, themeId, mode });
    if (result.ok) await connection.roomChanged();
    setSaving(false);
    if (result.ok) onDone();
    else toast({ title: result.message, variant: "destructive" });
  }

  return (
    <main
      data-slot="booth-setup"
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 py-5 sm:px-6"
    >
      <RoomHeader place="lobby" />
      <h2 className="font-display text-2xl">Chọn booth</h2>

      <section className="flex flex-col gap-2">
        <h3 className="font-display text-lg">Kiểu chụp</h3>
        <div className="flex flex-wrap gap-2">
          {MODES.map((one) => {
            const picked = (one === "shared") === (mode === "shared");
            return (
              <Button
                key={one}
                type="button"
                variant={picked ? "default" : "outline"}
                aria-pressed={picked}
                onClick={() => setMode(picked ? mode : one)}
              >
                {MODE_LABELS[one]}
              </Button>
            );
          })}
        </div>
      </section>

      {mode === "shared" ? null : (
        <section className="flex flex-col gap-2" data-slot="shoot-way">
          <h3 className="font-display text-lg">Cách chụp</h3>
          <div className="flex flex-wrap gap-2">
            {SHOOT_WAYS.map(({ mode: one, label }) => (
              <Button
                key={one}
                type="button"
                variant={one === mode ? "default" : "outline"}
                aria-pressed={one === mode}
                onClick={() => setMode(one)}
              >
                {label}
              </Button>
            ))}
          </div>
        </section>
      )}

      {themes?.length ? (
        <section className="flex flex-col gap-2">
          <h3 className="font-display text-lg">Theme</h3>
          <div className="scroll-row -mx-4 flex items-stretch gap-3 px-4 py-1.5 sm:mx-0 sm:px-1.5">
            <Button
              type="button"
              variant="outline"
              aria-pressed={themeId === null}
              className={cn("h-auto shrink-0", themeId === null && "ring-4 ring-primary")}
              onClick={() => chooseTheme(null)}
            >
              Không theme
            </Button>
            {themes.map((one) => (
              <ThemeCard
                key={one.id}
                theme={one}
                selected={one.id === themeId}
                onSelect={() => chooseTheme(one)}
              />
            ))}
          </div>
        </section>
      ) : null}

      <section className="flex flex-col gap-2">
        <h3 className="font-display text-lg">Frame</h3>
        {failed ? (
          <p role="alert" className="flex items-center gap-2 text-sm text-destructive">
            Chưa tải được frame.
            <Button type="button" size="sm" variant="outline" onClick={retry}>
              Thử lại
            </Button>
          </p>
        ) : null}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {choices?.map((frame) => (
            <FrameCard
              key={frame.id}
              frame={frame}
              mode={mode}
              selected={frame.id === frameId}
              onSelect={() => setFrameId(frame.id)}
            />
          ))}
        </div>
        <FrameUpload
          onUploaded={(id) => {
            retry();
            setFrameId(id);
          }}
        />
      </section>

      <div className="sticky bottom-0 z-20 -mx-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-4 sm:mx-0 sm:px-0">
        <Button
          type="button"
          size="lg"
          className="flex-1 sm:flex-none sm:px-12"
          disabled={!frameId || saving}
          onClick={() => void save()}
        >
          {saving ? "Đang lưu…" : "Xong"}
        </Button>
        <Button type="button" size="lg" variant="ghost" onClick={onDone}>
          Huỷ
        </Button>
        {/* The call goes on, so the camera and mic are still theirs to turn off. */}
        <DeviceButtons status={devices} onToggle={toggleDevice} />
      </div>
    </main>
  );
}
