"use client";

import * as React from "react";
import type { FrameSlot } from "@/core/contracts";
import { cn } from "@/core/ui";
import { DecorLayer, type DecorLayerProps } from "./decor-layer";
import { assetUrlOf } from "./draw-strip";
import { buildRenderPlan, type DrawImage } from "../logic/render";
import type { ShotRef, StripDoc, StripSlot } from "../logic/types";

/** Where a shot is found in `shotUrls`. */
export const shotKey = ({ round, userId }: ShotRef): string => `${round}:${userId}`;

export type StripViewProps = {
  doc: StripDoc;
  /** Image address by `shotKey`; shots without one leave their slot empty. */
  shotUrls?: Readonly<Record<string, string>>;
  /** Two short lines written in a slot that has no image yet. */
  slotLabel?: (slot: StripSlot) => readonly [string, string];
  /** With this, slots are buttons. */
  onSlotClick?: (index: number) => void;
  selectedSlot?: number | null;
  /** Address of a storage path named in the strip; without it only built-in pictures show. */
  assetUrl?: (path: string) => string | null;
  /** With this, text and stickers can be selected and dragged. */
  decor?: Pick<DecorLayerProps, "selected" | "onSelect" | "onMove">;
  className?: string;
};

const noAssets = () => null;

function ShotImage({ image, href, clipId }: { image: DrawImage; href: string; clipId: string }) {
  const { x, y, width, height, mirrored } = image;
  return (
    <g clipPath={`url(#${clipId})`}>
      <image
        data-slot="strip-shot"
        href={href}
        x={x}
        y={y}
        width={width}
        height={height}
        preserveAspectRatio="xMidYMid slice"
        transform={mirrored ? `translate(${2 * x + width} 0) scale(-1 1)` : undefined}
      />
    </g>
  );
}

/** Largest text that fits the slot: names can be 40 characters long. */
function fontSizeFor(text: string, slot: FrameSlot): number {
  const roomPerLetter = (slot.width * 0.9) / (Math.max(text.length, 1) * 0.6);
  return Math.min(Math.min(slot.width, slot.height) * 0.14, roomPerLetter);
}

/** A strip on screen, drawn from the same plan as the exported image. */
export function StripView({
  doc,
  shotUrls = {},
  slotLabel,
  onSlotClick,
  selectedSlot = null,
  assetUrl = noAssets,
  decor,
  className,
}: StripViewProps) {
  const id = React.useId();
  const { width, height, commands } = buildRenderPlan(doc);
  const images = commands.filter((command) => command.kind === "image");
  const overlay = doc.frame.overlay && assetUrlOf(doc.frame.overlay, assetUrl);
  const isFilled = (slot: StripSlot) =>
    slot.layers.every(({ shot }) => shot !== null && shotKey(shot) in shotUrls);

  return (
    <svg
      data-slot="strip-view"
      viewBox={`0 0 ${width} ${height}`}
      role={onSlotClick ? "group" : "img"}
      aria-label="Strip"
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
      {images.map((image, index) => {
        const href = shotUrls[shotKey(image.src)];
        const clip = doc.frame.slots.indexOf(image.clip);
        return href ? (
          <ShotImage key={index} image={image} href={href} clipId={`${id}-${clip}`} />
        ) : null;
      })}
      {overlay ? <image href={overlay} width={width} height={height} pointerEvents="none" /> : null}
      {doc.slots.map((slot) => {
        const box = doc.frame.slots[slot.index];
        if (!box) return null;
        const label = slotLabel && !isFilled(slot) ? slotLabel(slot) : null;
        const size = Math.min(box.width, box.height) * 0.14;
        const center = { x: box.x + box.width / 2, textAnchor: "middle" } as const;
        const middle = box.y + box.height / 2;
        const press = onSlotClick
          ? {
              role: "button",
              tabIndex: 0,
              "aria-pressed": selectedSlot === slot.index,
              "aria-label": label ? label.join(", ") : `Slot ${slot.index + 1}`,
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
            className={cn("fill-strip-muted-ink", onSlotClick && "cursor-pointer")}
            {...press}
          >
            <rect
              {...box}
              rx={box.radius}
              radius={undefined}
              fillOpacity={0}
              strokeWidth={size / 3}
              className={selectedSlot === slot.index ? "stroke-ring" : undefined}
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
