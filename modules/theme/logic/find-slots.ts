import type { FrameSlot } from "@/core/contracts";

/** Pixels at least this see-through count as part of a hole. */
const MAX_ALPHA = 128;
/** Smaller holes, as a share of the picture, are decoration. */
const MIN_SHARE = 0.01;

type Box = { left: number; top: number; right: number; bottom: number; area: number };

/** Marks every pixel of the hole that `start` is in, and measures it. */
function fill(open: Uint8Array, width: number, start: number): Box {
  const box: Box = { left: width, top: Infinity, right: -1, bottom: -1, area: 0 };
  const stack = [start];
  open[start] = 0;
  const visit = (index: number) => {
    if (!open[index]) return;
    open[index] = 0;
    stack.push(index);
  };
  while (stack.length) {
    const index = stack.pop()!;
    const x = index % width;
    const y = Math.floor(index / width);
    box.left = Math.min(box.left, x);
    box.right = Math.max(box.right, x);
    box.top = Math.min(box.top, y);
    box.bottom = Math.max(box.bottom, y);
    box.area += 1;
    if (x > 0) visit(index - 1);
    if (x < width - 1) visit(index + 1);
    visit(index - width);
    visit(index + width);
  }
  return box;
}

/** Rows from top to bottom, left to right within a row. */
function inReadingOrder(boxes: readonly Box[]): Box[] {
  const rows: Box[][] = [];
  for (const box of [...boxes].sort((a, b) => a.top - b.top)) {
    const first = rows.at(-1)?.[0];
    if (first && (box.top + box.bottom) / 2 <= first.bottom) rows.at(-1)!.push(box);
    else rows.push([box]);
  }
  return rows.flatMap((row) => row.sort((a, b) => a.left - b.left));
}

/**
 * The see-through holes of a picture, given as RGBA pixels: one slot each. What is see-through up
 * to the edge of the picture is its outside, not a hole.
 */
export function findSlots(rgba: Uint8ClampedArray, width: number, height: number): FrameSlot[] {
  const open = new Uint8Array(width * height);
  for (let i = 0; i < open.length; i++) open[i] = rgba[i * 4 + 3]! < MAX_ALPHA ? 1 : 0;

  const holes: Box[] = [];
  for (let i = 0; i < open.length; i++) {
    if (!open[i]) continue;
    const box = fill(open, width, i);
    const isInside =
      box.left > 0 && box.top > 0 && box.right < width - 1 && box.bottom < height - 1;
    if (isInside && box.area >= width * height * MIN_SHARE) holes.push(box);
  }
  // The picture covers the corners of round holes, so slots are plain boxes; one pixel larger on
  // each side so that no gap shows at the soft edge of a hole.
  return inReadingOrder(holes).map(({ left, top, right, bottom }) => ({
    x: left - 1,
    y: top - 1,
    width: right - left + 3,
    height: bottom - top + 3,
    radius: 0,
  }));
}
