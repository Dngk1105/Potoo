import { describe, expect, it } from "vitest";
import { onlyConnected, ovalMask } from "./mask";

const size = { width: 5, height: 3 };
const mask = (rows: readonly string[]) =>
  Float32Array.from([...rows.join("")], (letter) => (letter === "#" ? 1 : 0));
const rowsOf = (values: Float32Array) =>
  [0, 1, 2].map((row) =>
    [...values.slice(row * 5, row * 5 + 5)].map((value) => (value > 0.5 ? "#" : ".")).join(""),
  );

describe("onlyConnected", () => {
  it("drops whoever does not touch the person", () => {
    const both = mask(["##..#", "##..#", "##..."]);
    expect(rowsOf(onlyConnected(both, size, { x: 0.1, y: 0.1 }))).toEqual([
      "##...",
      "##...",
      "##...",
    ]);
  });
  it("does not jump from the end of a row to the next", () => {
    const apart = mask([".....", "....#", "#...."]);
    expect(rowsOf(onlyConnected(apart, size, { x: 0.9, y: 0.5 }))).toEqual([
      ".....",
      "....#",
      ".....",
    ]);
  });
  it("keeps everyone when nobody is where the face should be", () => {
    const both = mask(["#...#", "#...#", "....."]);
    expect(onlyConnected(both, size, { x: 0.5, y: 0.5 })).toBe(both);
  });
});

describe("ovalMask", () => {
  it("covers the head and the shoulders, not the corners", () => {
    const oval = ovalMask({ width: 100, height: 100 }, null);
    expect(oval[46 * 100 + 50]).toBe(1);
    expect(oval[95 * 100 + 50]).toBe(1);
    expect(oval[0]).toBe(0);
    expect(oval[99]).toBe(0);
  });
});
