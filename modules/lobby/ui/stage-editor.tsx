"use client";

import * as React from "react";
import { ArrowUpToLine, Image as ImageIcon, Minus, Plus, Rows2 } from "lucide-react";
import { Button, cn } from "@/core/ui";
import { findFace, lookForStage } from "@/modules/effects";
import { GroupStage } from "@/modules/group-slot";
import { useRoom } from "@/modules/room";
import {
  arrange,
  bringForward,
  setScene,
  type LayerPlacement,
  type StripDoc,
} from "@/modules/strip";
import { useTheme } from "@/modules/theme";
import type { Draft } from "../state/use-draft";

type Move = { userId: string; x: number; y: number };
type Change = Partial<Pick<LayerPlacement, "x" | "y" | "scale" | "row">>;

const ARROWS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-0.02, 0],
  ArrowRight: [0.02, 0],
  ArrowUp: [0, -0.02],
  ArrowDown: [0, 0.02],
};

type HandleProps = {
  name: string;
  placement: LayerPlacement;
  selected: boolean;
  onSelect: () => void;
  /** While dragging. */
  onMove: (x: number, y: number) => void;
  /** Let go. */
  onDrop: (x: number, y: number) => void;
};

/** Where one person stands: drag it, or use the arrow keys. */
function Handle({ name, placement, selected, onSelect, onMove, onDrop }: HandleProps) {
  const { x, y } = placement;
  // From the pointer to the middle of the handle, while it is held.
  const grab = React.useRef<{ dx: number; dy: number; moved: boolean } | null>(null);
  const at = (event: React.PointerEvent<HTMLElement>) => {
    const stage = event.currentTarget.parentElement!.getBoundingClientRect();
    return [
      (event.clientX - stage.left) / stage.width,
      (event.clientY - stage.top) / stage.height,
    ] as const;
  };
  return (
    <button
      type="button"
      data-slot="stage-handle"
      aria-pressed={selected}
      aria-label={`Chỗ đứng của ${name}`}
      style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
      className={cn(
        "absolute size-16 -translate-1/2 cursor-move touch-none rounded-full border-2 border-dashed border-transparent hover:border-ring focus-visible:border-ring focus-visible:outline-none sm:size-20",
        selected && "border-ring",
      )}
      onClick={onSelect}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        const [px, py] = at(event);
        grab.current = { dx: x - px, dy: y - py, moved: false };
      }}
      onPointerMove={(event) => {
        if (!grab.current) return;
        const [px, py] = at(event);
        grab.current.moved = true;
        onMove(px + grab.current.dx, py + grab.current.dy);
      }}
      onPointerUp={() => {
        if (grab.current?.moved) onDrop(x, y);
        grab.current = null;
      }}
      onKeyDown={(event) => {
        const step = ARROWS[event.key];
        if (!step) return;
        event.preventDefault();
        onDrop(x + step[0], y + step[1]);
      }}
    />
  );
}

type PersonToolsProps = {
  name: string;
  placement: LayerPlacement;
  onChange: (change: Change) => void;
  onForward: () => void;
};

function PersonTools({ name, placement, onChange, onForward }: PersonToolsProps) {
  const { row, scale } = placement;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-medium">{name}</span>
      <Button
        type="button"
        size="sm"
        variant="outline"
        aria-label="Nhỏ hơn"
        onClick={() => onChange({ scale: scale * 0.9 })}
      >
        <Minus aria-hidden="true" />
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        aria-label="To hơn"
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
        {row === "back" ? "Ra hàng trước" : "Ra hàng sau"}
      </Button>
      <Button type="button" size="sm" variant="outline" onClick={onForward}>
        <ArrowUpToLine aria-hidden="true" />
        Che người khác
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
      Đổi cảnh
    </Button>
  );
}

/** Everyone live in one slot of the strip to come. The host arranges them. */
export function StageEditor({ draft, doc }: { draft: Draft; doc: StripDoc }) {
  // `withProcessed` is not read: it makes this redraw when a worker starts or stops.
  const { info, isHost, presence, connection } = useRoom();
  const [slotIndex, setSlotIndex] = React.useState(0);
  const [selected, setSelected] = React.useState<string | null>(null);
  // What the host is doing, until the server has it.
  const [moving, setMoving] = React.useState<Move | null>(null);
  const shown = moving ? arrange(doc, moving.userId, moving) : doc;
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
  const move = (userId: string, x: number, y: number) => {
    setMoving({ userId, x, y });
    void put(arrange(doc, userId, { x, y }));
  };

  return (
    <section data-slot="stage-editor" aria-label="Cảnh chung" className="flex flex-col gap-2">
      <div className="relative mx-auto w-fit">
        <GroupStage
          doc={shown}
          slotIndex={slot.index}
          people={people}
          findFace={findFace}
          className="max-h-[50dvh] w-auto max-w-full"
        />
        {isHost
          ? slot.layers.map(({ shot, placement }) =>
              shot ? (
                <Handle
                  key={shot.userId}
                  name={nameOf(shot.userId)}
                  placement={placement}
                  selected={shot.userId === selected}
                  onSelect={() => setSelected(shot.userId)}
                  onMove={(x, y) => setMoving({ userId: shot.userId, x, y })}
                  onDrop={(x, y) => move(shot.userId, x, y)}
                />
              ) : null,
            )
          : null}
      </div>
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
            Round {round}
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
        />
      ) : null}
      {isHost ? (
        <p className="text-center text-sm text-muted-foreground">Kéo từng người để xếp chỗ đứng.</p>
      ) : null}
    </section>
  );
}
