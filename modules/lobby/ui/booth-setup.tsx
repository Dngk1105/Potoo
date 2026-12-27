"use client";

import { useTranslations } from "next-intl";
import Image from "next/image";
import * as React from "react";
import { Button, cardVariants, cn, toast } from "@/core/ui";
import { DeviceButtons, RoomHeader, roomClient, useRoom } from "@/modules/room";
import { isFrameValid, MAX_ROOM_MEMBERS, type StripMode } from "@/modules/strip";
import {
  deleteFrame,
  FrameThumbnail,
  FrameUpload,
  useFrames,
  useTheme,
  type Frame,
  type Theme,
} from "@/modules/theme";
import { framesFor } from "../logic/frames";

type Person = { x: number; y: number; className: string };

/** Head and shoulders. */
function Figure({ x, y, className }: Person) {
  return (
    <g transform={`translate(${x} ${y})`} className={className}>
      <circle cx="0" cy="-9" r="5.5" />
      <path d="M-10 8a10 10 0 0 1 20 0Z" />
    </g>
  );
}

/** What comes out, in small. */
function ModePicture({ mode }: { mode: StripMode }) {
  const box = { y: 4, width: 42, height: 40, rx: 4 };
  return (
    <svg viewBox="0 0 96 48" aria-hidden="true" className="h-12 w-24 shrink-0">
      {mode === "shared" ? (
        <>
          <rect {...box} x="3" width="90" className="fill-mango-soft" />
          <Figure x={34} y={36} className="fill-person-1" />
          <Figure x={62} y={36} className="fill-person-2" />
        </>
      ) : (
        <>
          <rect {...box} x="3" className="fill-accent" />
          <rect
            {...box}
            x="51"
            className={mode === "turns" ? "fill-none stroke-border" : "fill-accent"}
            strokeDasharray="4 3"
          />
          <Figure x={24} y={36} className="fill-person-1" />
          <Figure x={72} y={36} className={mode === "turns" ? "fill-border" : "fill-person-2"} />
        </>
      )}
    </svg>
  );
}

type ModeCardProps = {
  mode: StripMode;
  label: string;
  about: string;
  selected: boolean;
  onSelect: () => void;
};

function ModeCard({ mode, label, about, selected, onSelect }: ModeCardProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      data-slot="mode-option"
      className={cn(
        cardVariants({ variant: "interactive" }),
        "flex items-center gap-3 p-3 text-left sm:flex-col sm:items-start",
      )}
      onClick={onSelect}
    >
      <ModePicture mode={mode} />
      <span>
        <span className="block font-semibold">{label}</span>
        <span className="block text-sm text-muted-foreground">{about}</span>
      </span>
    </button>
  );
}

/** How many people a frame suits, e.g. "1, 2, 4 người". */
function suitedPeople(slotCount: number, mode: StripMode): string {
  const counts = Array.from({ length: MAX_ROOM_MEMBERS }, (_, i) => i + 1);
  return counts.filter((n) => isFrameValid(slotCount, n, mode)).join(", ");
}

function FrameCard({
  frame,
  mode,
  selected,
  deletable,
  onSelect,
}: {
  frame: Frame;
  mode: StripMode;
  selected: boolean;
  /** Room is left under the picture for the delete button laid over it. */
  deletable: boolean;
  onSelect: () => void;
}) {
  const t = useTranslations("lobby.frameCard");
  return (
    <button
      type="button"
      aria-pressed={selected}
      data-slot="frame-option"
      className={cn(
        cardVariants({ variant: "interactive" }),
        "flex w-full flex-col items-center gap-1.5 p-3",
        deletable && "pb-14",
      )}
      onClick={onSelect}
    >
      <FrameThumbnail
        manifest={frame.manifest}
        overlayUrl={frame.overlayUrl}
        className="size-auto h-24"
      />
      <span className="font-semibold">{frame.name}</span>
      <span className="text-xs text-muted-foreground">
        {t("suits", { people: suitedPeople(frame.manifest.slots.length, mode) })}
      </span>
    </button>
  );
}

type FrameGridProps = {
  frames: readonly Frame[];
  mode: StripMode;
  frameId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
};

function FrameGrid({ frames, mode, frameId, onSelect, onDelete }: FrameGridProps) {
  const t = useTranslations("lobby.frameGrid");
  /** The frame whose deletion takes one more tap. */
  const [asking, setAsking] = React.useState<string | null>(null);
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {frames.map((frame) => (
        <div key={frame.id} className="relative flex">
          <FrameCard
            frame={frame}
            mode={mode}
            selected={frame.id === frameId}
            deletable={!frame.isPublic && frame.id !== frameId}
            onSelect={() => onSelect(frame.id)}
          />
          {frame.isPublic || frame.id === frameId ? null : (
            <Button
              type="button"
              variant="ghost"
              data-burst="none"
              className="absolute bottom-2 left-2.5 z-10 h-7 min-h-7 px-2 text-sm text-destructive before:absolute before:-inset-2 before:content-[''] hover:bg-accent hover:text-destructive"
              aria-label={t("deleteLabel", { name: frame.name })}
              onClick={() => (asking === frame.id ? onDelete(frame.id) : setAsking(frame.id))}
            >
              {asking === frame.id ? t("confirmDelete") : t("delete")}
            </Button>
          )}
        </div>
      ))}
    </div>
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
        cardVariants({ variant: "interactive" }),
        "flex w-[168px] shrink-0 snap-start flex-col overflow-hidden text-left text-sm sm:w-52",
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
          className="h-20 w-full object-cover"
        />
      ) : null}
      <span className="px-3 pt-2 font-display text-lg">{theme.name}</span>
      <span className="line-clamp-2 px-3 pb-3 text-xs">{pitch}</span>
    </button>
  );
}

/** The host picks what the booth is: theme, frame and mode. */
export function BoothSetup({ onDone }: { onDone: () => void }) {
  const t = useTranslations("lobby.boothSetup");
  const modeCards: readonly { mode: StripMode; label: string; about: string }[] = [
    {
      mode: "per-person",
      label: t("modePerPersonLabel"),
      about: t("modePerPersonAbout"),
    },
    { mode: "turns", label: t("modeTurnsLabel"), about: t("modeTurnsAbout") },
    {
      mode: "shared",
      label: t("modeSharedLabel"),
      about: t("modeSharedAbout"),
    },
  ];
  const { info, connection, devices, toggleDevice } = useRoom();
  const { frames, failed, retry } = useFrames();
  const [frameId, setFrameId] = React.useState(info.frameId);
  const { themes, previewTheme } = useTheme();
  const [themeId, setThemeId] = React.useState(info.themeId);
  const theme = themes?.find(({ id }) => id === themeId) ?? null;
  const choices = frames && framesFor(frames, theme, themes ?? []);

  // Leaving setup without saving restores the room's committed theme.
  React.useEffect(() => () => previewTheme(undefined), [previewTheme]);

  function chooseTheme(next: Theme | null) {
    const nextId = next?.id ?? null;
    setThemeId(nextId);
    previewTheme(nextId);
    // A frame of the theme left behind would look odd; the new theme's first one is a start.
    const isPlain = !themes?.some(({ manifest }) => manifest.frames.includes(frameId ?? ""));
    if (next) setFrameId(next.manifest.frames[0] ?? frameId);
    else if (!isPlain) setFrameId(null);
  }
  const [mode, setMode] = React.useState(info.mode);
  const [saving, setSaving] = React.useState(false);

  const fits = ({ manifest }: Frame) =>
    isFrameValid(manifest.slots.length, info.members.length, mode);
  const fitting = choices?.filter(fits) ?? [];
  const others = choices?.filter((frame) => !fits(frame)) ?? [];

  async function remove(id: string) {
    if (await deleteFrame(id)) retry();
    else toast({ title: t("deleteFailed"), variant: "destructive" });
  }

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
      <h2 className="font-display text-2xl">{t("title")}</h2>

      <section className="flex flex-col gap-2">
        <h3 className="font-display text-lg">{t("modeHeading")}</h3>
        <div className="grid gap-2 sm:grid-cols-3 sm:gap-3">
          {modeCards.map((card) => (
            <ModeCard
              key={card.mode}
              {...card}
              selected={card.mode === mode}
              onSelect={() => setMode(card.mode)}
            />
          ))}
        </div>
      </section>

      {themes?.length ? (
        <section className="flex flex-col gap-2">
          <h3 className="font-display text-lg">{t("themeHeading")}</h3>
          <div className="scroll-row -mx-4 flex items-stretch gap-3 px-4 py-1.5 sm:mx-0 sm:flex-wrap sm:px-1.5">
            <button
              type="button"
              aria-pressed={themeId === null}
              className={cn(
                cardVariants({ variant: "interactive" }),
                "min-h-11 shrink-0 px-5 font-display font-extrabold",
              )}
              onClick={() => chooseTheme(null)}
            >
              {t("noTheme")}
            </button>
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
        <h3 className="font-display text-lg">{t("frameHeading")}</h3>
        {failed ? (
          <p role="alert" className="flex items-center gap-2 text-sm text-destructive">
            {t("framesFailed")}
            <Button type="button" size="sm" variant="mint" onClick={retry}>
              {t("retry")}
            </Button>
          </p>
        ) : null}
        <FrameGrid
          frames={fitting}
          mode={mode}
          frameId={frameId}
          onSelect={setFrameId}
          onDelete={(id) => void remove(id)}
        />
        {others.length > 0 ? (
          <details>
            <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-primary">
              {t("otherFrames", { count: others.length, people: info.members.length })}
            </summary>
            <FrameGrid
              frames={others}
              mode={mode}
              frameId={frameId}
              onSelect={setFrameId}
              onDelete={(id) => void remove(id)}
            />
          </details>
        ) : null}
        <FrameUpload
          onUploaded={(id) => {
            retry();
            setFrameId(id);
          }}
        />
      </section>

      {info.members.length > 1 ? (
        <p className="text-sm text-muted-foreground">{t("readyAgain")}</p>
      ) : null}
      <div
        data-slot="setup-dock"
        className="sticky bottom-0 z-20 -mx-4 flex flex-wrap items-center gap-2 border-t-2 border-border-control bg-card px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:-mx-2 sm:px-4"
      >
        <Button
          type="button"
          size="lg"
          className="flex-1 sm:flex-none sm:px-12"
          disabled={!frameId || saving}
          onClick={() => void save()}
        >
          {saving ? t("saving") : t("done")}
        </Button>
        <Button type="button" size="lg" variant="ghost" onClick={onDone}>
          {t("cancel")}
        </Button>
        <span className="grow" aria-hidden="true" />
        {/* The call goes on, so the camera and mic are still theirs to turn off. */}
        <DeviceButtons status={devices} onToggle={toggleDevice} />
      </div>
    </main>
  );
}
