"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { assetUrlOf, STICKER_SIZE } from "./draw-strip";
import type { StripDecor } from "../logic/types";

export type DecorLayerProps = {
  decor: readonly StripDecor[];
  /** Size of the strip, to turn pointer movement and key presses into strip pixels. */
  width: number;
  assetUrl: (path: string) => string | null;
  selected?: string | null;
  onSelect?: (id: string) => void;
  /** With this, decor can be dragged. */
  onMove?: (id: string, x: number, y: number) => void;
  onRemove?: (id: string) => void;
};

function Picture({ item, assetUrl }: { item: StripDecor } & Pick<DecorLayerProps, "assetUrl">) {
  if (item.kind === "text")
    return (
      <text
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={item.size}
        fontFamily={item.font}
        fill={item.color}
      >
        {item.value}
      </text>
    );
  const href = assetUrlOf(item.asset, assetUrl);
  const size = STICKER_SIZE * item.scale;
  return href ? <image href={href} x={-size / 2} y={-size / 2} width={size} height={size} /> : null;
}

/** About as wide as the words: a letter is a bit over half as wide as it is high. */
function sizeOf(item: StripDecor) {
  if (item.kind === "text")
    return { width: item.value.length * item.size * 0.6, height: item.size * 1.4 };
  const size = STICKER_SIZE * item.scale;
  return { width: size, height: size };
}

/** Two lines, so that it shows on any photo. */
function SelectionBox({ item, line }: { item: StripDecor; line: number }) {
  const { width, height } = sizeOf(item);
  const box = {
    x: -width / 2 - line * 2,
    y: -height / 2 - line * 2,
    width: width + line * 4,
    height: height + line * 4,
    rx: line * 2,
  };
  return (
    <g data-slot="decor-selection" fill="none" pointerEvents="none">
      <rect {...box} className="stroke-sticker" strokeWidth={line * 2} />
      <rect
        {...box}
        className="stroke-primary"
        strokeWidth={line}
        strokeDasharray={`${line * 3} ${line * 2}`}
      />
    </g>
  );
}

/** Same point on the strip, whatever size it has on screen. */
function toStrip(svg: SVGSVGElement, event: React.PointerEvent) {
  const matrix = svg.getScreenCTM();
  return matrix && new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
}

const ARROWS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

function DecorItem({
  item,
  width,
  assetUrl,
  selected,
  onSelect,
  onMove,
  onRemove,
}: { item: StripDecor } & Omit<DecorLayerProps, "decor">) {
  const t = useTranslations("studio.strip.decorLayer");
  // Where the pointer holds the item, then where it has been dragged to.
  const grab = React.useRef<{ dx: number; dy: number } | null>(null);
  const [dragged, setDragged] = React.useState<{ x: number; y: number } | null>(null);
  const { x, y } = dragged ?? item;

  const edit = onMove
    ? {
        role: "button",
        tabIndex: 0,
        "aria-label":
          item.kind === "text" ? t("textLabel", { value: item.value }) : t("stickerLabel"),
        "aria-pressed": selected === item.id,
        style: { touchAction: "none" },
        onFocus: () => onSelect?.(item.id),
        onPointerDown: (event: React.PointerEvent<SVGGElement>) => {
          const point = toStrip(event.currentTarget.ownerSVGElement!, event);
          if (!point) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          grab.current = { dx: item.x - point.x, dy: item.y - point.y };
          onSelect?.(item.id);
        },
        onPointerMove: (event: React.PointerEvent<SVGGElement>) => {
          const point = grab.current && toStrip(event.currentTarget.ownerSVGElement!, event);
          if (point && grab.current)
            setDragged({ x: point.x + grab.current.dx, y: point.y + grab.current.dy });
        },
        onPointerUp: () => {
          grab.current = null;
          setDragged(null);
          if (dragged) onMove(item.id, dragged.x, dragged.y);
        },
        onPointerCancel: () => {
          grab.current = null;
          setDragged(null);
        },
        onKeyDown: (event: React.KeyboardEvent) => {
          if (onRemove && (event.key === "Delete" || event.key === "Backspace")) {
            event.preventDefault();
            onRemove(item.id);
            return;
          }
          const step = ARROWS[event.key];
          if (!step) return;
          event.preventDefault();
          onMove(item.id, item.x + step[0] * width * 0.02, item.y + step[1] * width * 0.02);
        },
      }
    : { pointerEvents: "none" as const };

  return (
    <g
      data-slot="strip-decor"
      data-kind={item.kind}
      transform={`translate(${x} ${y}) rotate(${item.rotation})`}
      className={onMove ? "cursor-move focus:outline-none" : undefined}
      opacity={selected && selected !== item.id ? 0.6 : undefined}
      {...edit}
    >
      <Picture item={item} assetUrl={assetUrl} />
      {onMove && selected === item.id ? <SelectionBox item={item} line={width * 0.008} /> : null}
    </g>
  );
}

/** Text and stickers on top of a strip. */
export function DecorLayer({ decor, ...rest }: DecorLayerProps) {
  return decor.map((item) => <DecorItem key={item.id} item={item} {...rest} />);
}
