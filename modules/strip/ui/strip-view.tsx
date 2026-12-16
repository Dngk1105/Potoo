"use client";

import { useTranslations } from "next-intl";
import * as React from "react";
import type { FrameSlot } from "@/core/contracts";
import { cn } from "@/core/ui";
import type { ShotRef, StripDoc, StripSlot } from "../logic/types";
import { buildRenderPlan } from "../logic/render";
import { useSlotDrag } from "../state/use-slot-drag";
import { DecorLayer, type DecorLayerProps } from "./decor-layer";
import { assetUrlOf } from "./draw-strip";
import { CutOutImage, SceneImage, ShotImage } from "./shot-image";

/** Where a shot is found in `shotUrls`. */
export const shotKey = ({ round, userId }: ShotRef): string => `${round}:${userId}`;

export type StripViewProps = {
  doc: StripDoc;
  /** Image address by `shotKey`; shots without one leave their slot empty. */
  shotUrls?: Readonly<Record<string, string>>;
  /** In "shared" mode, the mask of each shot by `shotKey`: people show without their background. */
  maskUrls?: Readonly<Record<string, string>>;
  /** Two short lines written in a slot that has no image yet. */
  slotLabel?: (slot: StripSlot) => readonly [string, string];
  /** Classes for a slot that has no image yet: of the box, and of the words in it. */
  slotTone?: (slot: StripSlot) => { box: string; ink: string } | undefined;
  /** With this, slots are buttons. */
  onSlotClick?: (index: number) => void;
  /** With this, a slot can be dragged onto another to swap them. */
  onSlotSwap?: (from: number, to: number) => void;
  selectedSlot?: number | null;
  /** Address of a storage path named in the strip; without it only built-in pictures show. */
  assetUrl?: (path: string) => string | null;
  /** With this, text and stickers can be selected and dragged. */
  decor?: Pick<DecorLayerProps, "selected" | "onSelect" | "onMove" | "onRemove">;
  /** What a screen reader says of it. */
  label?: string;
  className?: string;
};

const noAssets = () => null;

/** Largest text that fits the slot: names can be 40 characters long. */
function fontSizeFor(text: string, slot: FrameSlot): number {
  const roomPerLetter = (slot.width * 0.9) / (Math.max(text.length, 1) * 0.6);
  return Math.min(Math.min(slot.width, slot.height) * 0.14, roomPerLetter);
}

type RingInput = {
  picked: number | null;
  index: number;
  target: boolean;
  dragging: boolean;
  canSwap: boolean;
};

/**
 * The outline of a slot: solid on the picked one, dashed on the others while one is picked
 * (they are where it can go), and bolder on the one a drag would land on.
 */
function slotRing({ picked, index, target, dragging, canSwap }: RingInput) {
  if (picked === index || dragging) return { className: "stroke-primary", dashed: false };
  if (target) return { className: "stroke-primary", dashed: true };
  if (canSwap && picked !== null)
    return { className: "stroke-primary/60 motion-safe:animate-pulse", dashed: true };
  return { className: "", dashed: false };
}

/** A strip on screen, drawn from the same plan as the exported image. */
export function StripView({
  doc,
  shotUrls = {},
  maskUrls = {},
  slotLabel,
  slotTone,
  onSlotClick,
  onSlotSwap,
  selectedSlot = null,
  assetUrl = noAssets,
  decor,
  label: labelOfStrip,
  className,
}: StripViewProps) {
  const t = useTranslations("studio.strip.stripView");
  const name = labelOfStrip ?? t("defaultLabel");
  const id = React.useId();
  const { width, height, commands } = buildRenderPlan(doc);
  const overlay = doc.frame.overlay && assetUrlOf(doc.frame.overlay, assetUrl);
  const drag = useSlotDrag(onSlotSwap);
  const isFilled = (slot: StripSlot) =>
    slot.layers.every(({ shot }) => shot !== null && shotKey(shot) in shotUrls);

  return (
    <svg
      data-slot="strip-view"
      viewBox={`0 0 ${width} ${height}`}
      role={onSlotClick ? "group" : "img"}
      aria-label={name}
      className={cn("border border-border bg-strip-light-surface", className)}
    >
      <defs>
        {doc.frame.slots.map((slot, index) => (
          <clipPath key={index} id={`${id}-${index}`}>
            <rect x={slot.x} y={slot.y} width={slot.width} height={slot.height} rx={slot.radius} />
          </clipPath>
        ))}
      </defs>
      {doc.frame.slots.map((slot, index) => (
        <rect
          key={index}
          x={slot.x}
          y={slot.y}
          width={slot.width}
          height={slot.height}
          rx={slot.radius}
          className="fill-strip-muted-surface"
        />
      ))}
      {commands.map((command, index) => {
        if (command.kind !== "image" && command.kind !== "scene") return null;
        const clipId = `${id}-${doc.frame.slots.indexOf(command.clip)}`;
        if (command.kind === "scene")
          return (
            <SceneImage
              key={index}
              clip={command.clip}
              clipId={clipId}
              href={assetUrlOf(command.path, assetUrl)}
            />
          );
        const key = shotKey(command.src);
        const href = shotUrls[key];
        if (!href) return null;
        const photo = { image: command, href, clipId };
        const maskUrl = command.cutOut ? maskUrls[key] : undefined;
        return maskUrl ? (
          <CutOutImage key={index} {...photo} maskUrl={maskUrl} />
        ) : (
          <ShotImage key={index} {...photo} />
        );
      })}
      {overlay ? <image href={overlay} width={width} height={height} pointerEvents="none" /> : null}
      {doc.slots.map((slot) => {
        const box = doc.frame.slots[slot.index];
        if (!box) return null;
        const label = slotLabel && !isFilled(slot) ? slotLabel(slot) : null;
        const tone = isFilled(slot) ? undefined : slotTone?.(slot);
        const size = Math.min(box.width, box.height) * 0.14;
        const marks = drag.marks(slot.index);
        const ring = slotRing({
          picked: selectedSlot,
          index: slot.index,
          target: marks.target,
          dragging: marks.dragging,
          canSwap: Boolean(onSlotClick),
        });
        const center = { x: box.x + box.width / 2, textAnchor: "middle" } as const;
        const middle = box.y + box.height / 2;
        const press = onSlotClick
          ? {
              role: "button",
              tabIndex: 0,
              "aria-pressed": selectedSlot === slot.index,
              "aria-label": label ? label.join(", ") : t("slotNumber", { n: slot.index + 1 }),
              onClick: () => onSlotClick(slot.index),
              onKeyDown: (event: React.KeyboardEvent) => {
                if (event.key !== "Enter" && event.key !== " ") return;
                event.preventDefault();
                onSlotClick(slot.index);
              },
            }
          : {};
        return (
          <g
            key={slot.index}
            data-slot="strip-slot"
            data-index={slot.index}
            data-dragging={marks.dragging || undefined}
            data-drop-target={marks.target || undefined}
            style={onSlotSwap ? { touchAction: "none" } : undefined}
            transform={
              marks.dragging ? `translate(${marks.offset.x} ${marks.offset.y})` : undefined
            }
            className={cn(
              tone?.ink ?? "fill-strip-muted-ink",
              onSlotClick && "cursor-pointer",
              onSlotSwap && "cursor-grab",
              marks.dragging && "opacity-60",
            )}
            {...press}
            {...drag.bind(slot.index)}
          >
            <rect
              {...box}
              rx={box.radius}
              radius={undefined}
              fillOpacity={tone ? 1 : 0}
              strokeWidth={size / 3}
              className={cn(tone?.box, ring.className)}
              strokeDasharray={ring.dashed ? size : undefined}
            />
            {label ? (
              <>
                <text
                  {...center}
                  y={middle}
                  fontSize={fontSizeFor(label[0], box)}
                  className="font-semibold"
                >
                  {label[0]}
                </text>
                <text {...center} y={middle + size * 1.3} fontSize={size * 0.8}>
                  {label[1]}
                </text>
              </>
            ) : null}
          </g>
        );
      })}
      <DecorLayer decor={doc.decor} width={width} assetUrl={assetUrl} {...decor} />
    </svg>
  );
}
