export const MAX_CANVAS_SIDE = 4000;
export const MAX_CANVAS_AREA = 16_000_000;
export const MAX_CANVAS_JSON_BYTES = 256 * 1024;

const MIN_FRAME_SIDE = 100;
const MAX_SLOTS = 24;
const MAX_DECOR = 100;
const MAX_NUMBER_ABS = 10_000;
const MAX_DEPTH = 12;
const MAX_NODES = 4000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function inRange(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

function validSlot(slot: unknown, frameWidth: number, frameHeight: number): boolean {
  if (!isRecord(slot)) return false;
  const { x, y, width, height, radius } = slot;
  if (!inRange(x, 0, frameWidth) || !inRange(y, 0, frameHeight)) return false;
  if (!inRange(width, 1, frameWidth) || !inRange(height, 1, frameHeight)) return false;
  if (!inRange(radius, 0, MAX_CANVAS_SIDE)) return false;
  return x + width <= frameWidth && y + height <= frameHeight;
}

function validFrame(frame: unknown): boolean {
  if (!isRecord(frame)) return false;
  const { width, height } = frame;
  if (!inRange(width, MIN_FRAME_SIDE, MAX_CANVAS_SIDE)) return false;
  if (!inRange(height, MIN_FRAME_SIDE, MAX_CANVAS_SIDE)) return false;
  if (!("slots" in frame)) return true;
  if (!Array.isArray(frame.slots) || frame.slots.length > MAX_SLOTS) return false;
  return frame.slots.every((slot) => validSlot(slot, width, height));
}

function validDecorItem(item: unknown): boolean {
  if (!isRecord(item)) return false;
  if (!inRange(item.x, -MAX_NUMBER_ABS, MAX_NUMBER_ABS)) return false;
  if (!inRange(item.y, -MAX_NUMBER_ABS, MAX_NUMBER_ABS)) return false;
  if (!inRange(item.rotation, -MAX_NUMBER_ABS, MAX_NUMBER_ABS)) return false;
  if ("size" in item && !inRange(item.size, 1, 1000)) return false;
  if ("scale" in item && !inRange(item.scale, 0.01, 50)) return false;
  return true;
}

function hasSaneNumbers(root: unknown): boolean {
  const stack: Array<{ value: unknown; depth: number }> = [{ value: root, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const current = stack.pop()!;
    if (++nodes > MAX_NODES || current.depth > MAX_DEPTH) return false;
    const { value, depth } = current;
    if (typeof value === "number") {
      if (!Number.isFinite(value) || Math.abs(value) > MAX_NUMBER_ABS) return false;
      continue;
    }
    if (!value || typeof value !== "object") continue;
    const children = Array.isArray(value) ? value : Object.values(value);
    for (const child of children) stack.push({ value: child, depth: depth + 1 });
  }
  return true;
}

/** Rejects absurd dimensions, huge trees, or non-finite numbers before saving `canvas_json`. */
export function isValidCanvasJson(canvas: unknown): canvas is Record<string, unknown> {
  if (!isRecord(canvas)) return false;
  if (!inRange(canvas.version, 1, 100) || !Number.isInteger(canvas.version)) return false;
  if ("frame" in canvas && !validFrame(canvas.frame)) return false;
  if ("slots" in canvas && (!Array.isArray(canvas.slots) || canvas.slots.length > MAX_SLOTS))
    return false;
  if (
    "decor" in canvas &&
    (!Array.isArray(canvas.decor) ||
      canvas.decor.length > MAX_DECOR ||
      !canvas.decor.every(validDecorItem))
  )
    return false;
  return hasSaneNumbers(canvas);
}
