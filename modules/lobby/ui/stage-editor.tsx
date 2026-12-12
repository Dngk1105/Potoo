"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import {
  ArrowUpToLine,
  Image as ImageIcon,
  Minus,
  Move as MoveIcon,
  Plus,
  Rows2,
} from "lucide-react";
import { Button, cn } from "@/core/ui";
import { findFace, lookForStage } from "@/modules/effects";
import { GroupStage } from "@/modules/group-slot";
import { personTone, useRoom } from "@/modules/room";
import {
  arrange,
  bringForward,
  setScene,
  type LayerPlacement,
  type StripDoc,
} from "@/modules/strip";
import { useTheme } from "@/modules/theme";
import type { Draft } from "../state/use-draft";

type Spot = { x: number; y: number };
type Move = Spot & { userId: string };
type Change = Partial<Omit<LayerPlacement, "mirrored">>;

const ARROWS: Record<string, Spot> = {
  ArrowLeft: { x: -0.02, y: 0 },
  ArrowRight: { x: 0.02, y: 0 },
  ArrowUp: { x: 0, y: -0.02 },
  ArrowDown: { x: 0, y: 0.02 },
};

type HandleProps = {
  name: string;
  tone: string;
  x: number;
  selected: boolean;
  onSelect: () => void;
  onStep: (step: Spot) => void;
};

/** The name of a person, below them. For the keyboard, and to see who can be dragged. */
function Handle({ name, tone, x, selected, onSelect, onStep }: HandleProps) {
  const t = useTranslations("lobby.handle");
  return (
    <button
      type="button"
      data-slot="stage-handle"
      aria-pressed={selected}
      aria-label={t("spotLabel", { name })}
      style={{ left: `${x * 100}%` }}
      className={cn(
        "absolute bottom-0 flex min-h-11 max-w-32 -translate-x-1/2 cursor-grab items-center gap-1 rounded-full px-3 text-xs font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring",
        tone,
        selected && "ring-4 ring-sticker",
      )}
      onClick={onSelect}
      onKeyDown={(event) => {
        const step = ARROWS[event.key];
        if (!step) return;
        event.preventDefault();
        onStep(step);
      }}
    >
      <MoveIcon className="size-3 shrink-0" aria-hidden="true" />
      <span className="truncate">{name}</span>
    </button>
  );
}

/** Who stands nearest to a point of the stage. */
function nearest(spots: ReadonlyMap<string, Spot>, point: Spot): [string, Spot] | null {
  const far = ([, spot]: [string, Spot]) =>
    Math.abs(spot.x - point.x) + 0.3 * Math.abs(spot.y - point.y);
  return [...spots].sort((a, b) => far(a) - far(b))[0] ?? null;
}

type DragAreaProps = {
  spots: React.RefObject<Map<string, Spot>>;
  /** Every finger movement drags. */
  free: boolean;
  onPick: (userId: string) => void;
  /** While dragging. */
  onMove: (move: Move) => void;
  onDrop: (move: Move) => void;
  children: React.ReactNode;
};

/** Grab a person anywhere and drag them. */
function DragArea({ spots, free, onPick, onMove, onDrop, children }: DragAreaProps) {
  const held = React.useRef<{ userId: string; from: Spot; spot: Spot; last: Move | null } | null>(
    null,
  );
  const at = (event: React.PointerEvent<HTMLElement>): Spot => {
    const stage = event.currentTarget.getBoundingClientRect();
    return {
      x: (event.clientX - stage.left) / stage.width,
      y: (event.clientY - stage.top) / stage.height,
    };
  };
  function letGo() {
    if (held.current?.last) onDrop(held.current.last);
    held.current = null;
  }
  return (
    <div
      className={cn(
        "relative mx-auto w-fit cursor-grab active:cursor-grabbing",
        // Until somebody is picked, a finger moving up or down scrolls the page.
        free ? "touch-none" : "touch-pan-y",
      )}
      onPointerDown={(event) => {
        const from = at(event);
        const found = nearest(spots.current, from);
        if (!found) return;
        const [userId, spot] = found;
        held.current = { userId, from, spot, last: null };
        onPick(userId);
      }}
      onPointerMove={(event) => {
        if (!held.current) return;
        // Only now, so that a plain click still reaches the name tags.
        event.currentTarget.setPointerCapture(event.pointerId);
        const { userId, from, spot } = held.current;
        const now = at(event);
        const move = { userId, x: spot.x + now.x - from.x, y: spot.y + now.y - from.y };
        held.current.last = move;
        onMove(move);
      }}
      onPointerUp={letGo}
      onPointerCancel={letGo}
    >
      {children}
    </div>
  );
}

type PersonToolsProps = {
  name: string;
  placement: LayerPlacement;
  onChange: (change: Change) => void;
  onForward: () => void;
  onDone: () => void;
};

function PersonTools({ name, placement, onChange, onForward, onDone }: PersonToolsProps) {
  const t = useTranslations("lobby.personTools");
  const { row, scale } = placement;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-medium">{name}</span>
      <Button
        type="button"
        size="sm"
        variant="outline"
        aria-label={t("shrink")}
        onClick={() => onChange({ scale: scale * 0.9 })}
      >
        <Minus aria-hidden="true" />
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        aria-label={t("grow")}
        onClick={() => onChange({ scale: scale * 1.1 })}
      >
        <Plus aria-hidden="true" />
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => onChange({ row: row === "back" ? "front" : "back" })}
      >
        <Rows2 aria-hidden="true" />
        {row === "back" ? t("toFrontRow") : t("toBackRow")}
      </Button>
      <Button type="button" size="sm" variant="outline" onClick={onForward}>
        <ArrowUpToLine aria-hidden="true" />
        {t("forward")}
      </Button>
      <Button type="button" size="sm" onClick={onDone}>
        {t("done")}
      </Button>
    </div>
  );
}

/** Scenes of the theme take turns in the slot on show. */
function SceneButton({
  doc,
  slotIndex,
  onChange,
}: {
  doc: StripDoc;
  slotIndex: number;
  onChange: (doc: StripDoc) => void;
}) {
  const t = useTranslations("lobby.sceneButton");
  const scenes = useTheme().theme?.manifest.scenes ?? [];
  if (scenes.length < 2) return null;
  const current = doc.slots.find(({ index }) => index === slotIndex)?.scene?.background;
  const next = (scenes.findIndex(({ background }) => background === current) + 1) % scenes.length;
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      onClick={() => onChange(setScene(doc, slotIndex, scenes[next]!))}
    >
      <ImageIcon aria-hidden="true" />
      {t("changeScene")}
    </Button>
  );
}

/** Everyone live in one slot of the strip to come. The host arranges them. */
export function StageEditor({ draft, doc }: { draft: Draft; doc: StripDoc }) {
  const t = useTranslations("lobby.stageEditor");
  // `withProcessed` is not read: it makes this redraw when a worker starts or stops.
  const { info, isHost, presence, connection } = useRoom();
  const [slotIndex, setSlotIndex] = React.useState(0);
  const [selected, setSelected] = React.useState<string | null>(null);
  const spots = React.useRef(new Map<string, Spot>());
  const [tooClose, setTooClose] = React.useState<readonly string[]>([]);
  // What the host is doing, until the server has it.
  const [moving, setMoving] = React.useState<Move | null>(null);
  const shown = moving
    ? arrange(doc, moving.userId, { x: moving.x, y: moving.y, lifted: true })
    : doc;
  const slot = shown.slots.find(({ index }) => index === slotIndex) ?? shown.slots[0]!;
  const nameOf = (id: string) => info.members.find(({ userId }) => userId === id)?.name ?? "?";
  const people = info.members.map(({ userId }) => ({
    userId,
    video: connection.video(userId),
    processed: connection.processedVideo(userId),
    ...lookForStage(presence[userId]?.look),
  }));
  const picked = slot.layers.find(({ shot }) => shot?.userId === selected);

  async function put(next: StripDoc) {
    await draft.put(next);
    setMoving(null);
  }
  function step(userId: string, placement: LayerPlacement, { x, y }: Spot) {
    const from = spots.current.get(userId)?.y ?? placement.y;
    void put(
      arrange(doc, userId, {
        x: placement.x + x,
        ...(y !== 0 && { y: from + y, lifted: true }),
      }),
    );
  }

  const stage = (
    <GroupStage
      doc={shown}
      slotIndex={slot.index}
      people={people}
      findFace={findFace}
      onTooClose={setTooClose}
      spots={spots}
      className="max-h-[50dvh] w-auto max-w-full"
    />
  );
  return (
    <section
      data-slot="stage-editor"
      aria-label={t("sectionLabel")}
      className="flex flex-col gap-2"
    >
      {isHost ? (
        <DragArea
          spots={spots}
          free={selected !== null}
          onPick={setSelected}
          onMove={setMoving}
          onDrop={({ userId, x, y }) => void put(arrange(doc, userId, { x, y, lifted: true }))}
        >
          {stage}
          {slot.layers.map(({ shot, placement }) =>
            shot ? (
              <Handle
                key={shot.userId}
                name={nameOf(shot.userId)}
                tone={personTone(info.members, shot.userId)}
                x={placement.x}
                selected={shot.userId === selected}
                onSelect={() => setSelected(shot.userId)}
                onStep={(by) => step(shot.userId, placement, by)}
              />
            ) : null,
          )}
        </DragArea>
      ) : (
        <div className="mx-auto w-fit">{stage}</div>
      )}
      {tooClose.length > 0 ? (
        <p role="status" className="rounded-xl bg-sun px-4 py-2 text-center text-sm text-sun-ink">
          {t("tooClose", { names: tooClose.map(nameOf).join(", ") })}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {shown.slots.map(({ index, round }) => (
          <Button
            key={index}
            type="button"
            size="sm"
            variant={index === slot.index ? "default" : "outline"}
            aria-pressed={index === slot.index}
            onClick={() => setSlotIndex(index)}
          >
            {t("round", { round })}
          </Button>
        ))}
        {isHost ? (
          <SceneButton doc={doc} slotIndex={slot.index} onChange={(next) => void put(next)} />
        ) : null}
      </div>
      {isHost && selected && picked ? (
        <PersonTools
          name={nameOf(selected)}
          placement={picked.placement}
          onChange={(change) => void put(arrange(doc, selected, change))}
          onForward={() => void put(bringForward(doc, selected))}
          onDone={() => setSelected(null)}
        />
      ) : null}
      {isHost ? <p className="text-center text-sm text-muted-foreground">{t("hint")}</p> : null}
    </section>
  );
}
