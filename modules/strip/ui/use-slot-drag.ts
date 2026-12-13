"use client";

import * as React from "react";

/** Pointer travel below this is a tap, not a drag. */
const DRAG_THRESHOLD_PX = 8;

type Drag = { from: number; x: number; y: number; moved: boolean };
type Offset = { x: number; y: number };
const NO_OFFSET: Offset = { x: 0, y: 0 };

export type SlotDrag = {
  /** Slot being dragged, once the pointer has really moved. */
  from: number | null;
  /** Slot under the pointer while dragging. */
  over: number | null;
  /** How slot `index` looks right now. */
  marks: (index: number) => { dragging: boolean; target: boolean; offset: Offset };
  /** Spread onto each slot. */
  bind: (index: number) => {
    onPointerDown: (event: React.PointerEvent) => void;
    onPointerMove: (event: React.PointerEvent) => void;
    onPointerUp: (event: React.PointerEvent) => void;
    onPointerCancel: () => void;
    onClickCapture: (event: React.MouseEvent) => void;
  };
};

/** The slot under a point, other than the one being dragged (which sits under the pointer). */
function slotUnder(x: number, y: number, skip: number): number | null {
  for (const element of document.elementsFromPoint(x, y)) {
    const index = element.closest<SVGElement>('[data-slot="strip-slot"]')?.dataset.index;
    if (index !== undefined && Number(index) !== skip) return Number(index);
  }
  return null;
}

/** Pointer travel in the strip's own units, whatever size it is drawn at. */
function travel(event: React.PointerEvent, start: Drag): Offset {
  const scale = (event.currentTarget as SVGGraphicsElement).ownerSVGElement?.getScreenCTM()?.a || 1;
  return { x: (event.clientX - start.x) / scale, y: (event.clientY - start.y) / scale };
}

/** Drag one slot onto another to swap them; a plain tap still reaches `onClick`. */
export function useSlotDrag(onSwap: ((from: number, to: number) => void) | undefined): SlotDrag {
  const drag = React.useRef<Drag | null>(null);
  const justDragged = React.useRef(false);
  const [from, setFrom] = React.useState<number | null>(null);
  const [over, setOver] = React.useState<number | null>(null);
  const [offset, setOffset] = React.useState<Offset>(NO_OFFSET);

  function reset() {
    drag.current = null;
    setFrom(null);
    setOver(null);
    setOffset(NO_OFFSET);
  }

  const bind: SlotDrag["bind"] = (index) => ({
    onPointerDown(event) {
      justDragged.current = false;
      if (!onSwap || event.button !== 0) return;
      drag.current = { from: index, x: event.clientX, y: event.clientY, moved: false };
    },
    onPointerMove(event) {
      const current = drag.current;
      if (!current) return;
      const far =
        Math.hypot(event.clientX - current.x, event.clientY - current.y) > DRAG_THRESHOLD_PX;
      if (!current.moved && !far) return;
      if (!current.moved) {
        current.moved = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        setFrom(current.from);
      }
      setOffset(travel(event, current));
      setOver(slotUnder(event.clientX, event.clientY, current.from));
    },
    onPointerUp(event) {
      const current = drag.current;
      if (!current?.moved) {
        reset();
        return;
      }
      const target = slotUnder(event.clientX, event.clientY, current.from);
      justDragged.current = true;
      reset();
      if (target !== null && target !== current.from) onSwap?.(current.from, target);
    },
    onPointerCancel: reset,
    onClickCapture(event) {
      if (!justDragged.current) return;
      justDragged.current = false;
      event.stopPropagation();
    },
  });

  const marks = (index: number) => ({
    dragging: from === index,
    target: from !== null && from !== index && over === index,
    offset: from === index ? offset : NO_OFFSET,
  });

  return { from, over, marks, bind };
}
