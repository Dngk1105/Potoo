import { expect, test } from "vitest";
import { isTooClose, steadyFace } from "./steady-face";

const face = { x: 0.4, y: 0.3, width: 0.2, height: 0.35, rotation: 0, aspect: 16 / 9 };

test("breathing changes nothing", () => {
  expect(steadyFace(face, { ...face, height: 0.36, x: 0.42 })).toBe(face);
});

test("someone who moved back ends up measured where they are now", () => {
  const back = { ...face, height: 0.2, width: 0.11 };
  let seen = face;
  for (let i = 0; i < 20; i++) seen = steadyFace(seen, back);
  expect(seen.height).toBeLessThan(back.height * 1.07);
});

test("a turned phone is measured afresh", () => {
  const turned = { ...face, aspect: 3 / 4 };
  expect(steadyFace(face, turned)).toBe(turned);
});

test("too close when the shoulders do not fit", () => {
  expect(isTooClose(face)).toBe(false);
  expect(isTooClose({ ...face, width: 0.57 })).toBe(true);
});
