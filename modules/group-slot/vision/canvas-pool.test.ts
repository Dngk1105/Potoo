import { afterEach, expect, test, vi } from "vitest";
import { clearCanvasPool, pooledCanvas } from "./canvas-pool";

afterEach(() => {
  clearCanvasPool();
  vi.unstubAllGlobals();
});

test("reuses the same canvas element per key and resizes only on dimension change", () => {
  const created: Array<{ width: number; height: number }> = [];
  vi.stubGlobal("document", {
    createElement: () => {
      const el = { width: 0, height: 0 };
      created.push(el);
      return el;
    },
  });

  const first = pooledCanvas("u1:frame", 480, 270);
  const second = pooledCanvas("u1:frame", 480, 270);
  const resized = pooledCanvas("u1:frame", 320, 240);
  const other = pooledCanvas("u2:frame", 480, 270);

  expect(second).toBe(first);
  expect(resized).toBe(first);
  expect(resized.width).toBe(320);
  expect(resized.height).toBe(240);
  expect(other).not.toBe(first);
  expect(created).toHaveLength(2);
});
