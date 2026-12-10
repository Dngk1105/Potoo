import { describe, expect, it } from "vitest";
import { findSlots } from "./find-slots";

/** "." is see-through, anything else is solid. */
function picture(rows: readonly string[]) {
  const width = rows[0]!.length;
  const rgba = new Uint8ClampedArray(width * rows.length * 4);
  [...rows.join("")].forEach((letter, i) => {
    rgba[i * 4 + 3] = letter === "." ? 0 : 255;
  });
  return findSlots(rgba, width, rows.length);
}

describe("findSlots", () => {
  it("finds each hole, in reading order", () => {
    const slots = picture([
      "##########",
      "######..##",
      "#...##..##",
      "#...##..##",
      "##########",
      "#...######",
      "##########",
    ]);
    expect(slots.map(({ x, y }) => [x, y])).toEqual([
      [0, 1],
      [5, 0],
      [0, 4],
    ]);
    expect(slots[0]).toEqual({ x: 0, y: 1, width: 5, height: 4, radius: 0 });
  });

  it("boxes a hole that is not a rectangle", () => {
    expect(picture(["#####", "##.##", "#...#", "##.##", "#####"])).toEqual([
      { x: 0, y: 0, width: 5, height: 5, radius: 0 },
    ]);
  });

  it("leaves out the outside of the picture, also across its left and right edge", () => {
    expect(picture(["...", "...", "..."])).toEqual([]);
    expect(picture(["#####", "#####", "....#", "#####", "#...."])).toEqual([]);
  });

  it("leaves out specks", () => {
    const rows = Array.from({ length: 20 }, () => "#".repeat(20));
    rows[5] = `#####.${"#".repeat(14)}`;
    expect(picture(rows)).toEqual([]);
  });
});
