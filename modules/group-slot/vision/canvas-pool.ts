const pool = new Map<string, HTMLCanvasElement>();

/**
 * Reuse a scratch canvas for a given logical key, resizing only when dimensions change.
 * Avoids allocating and GC-ing HTMLCanvasElement instances on every video frame.
 */
export function pooledCanvas(key: string, width: number, height: number): HTMLCanvasElement {
  let canvas = pool.get(key);
  if (!canvas) {
    canvas = document.createElement("canvas");
    pool.set(key, canvas);
  }
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  return canvas;
}

/** Release cached scratch canvases (for tests or teardown). */
export function clearCanvasPool(prefix?: string): void {
  if (!prefix) {
    pool.clear();
    return;
  }
  for (const key of pool.keys()) {
    if (key.startsWith(prefix)) pool.delete(key);
  }
}
