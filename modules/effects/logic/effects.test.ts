import { describe, expect, it } from "vitest";
import { placeAccessory } from "@/modules/strip";
import {
  ACCESSORIES,
  chosenItems,
  FILTERS,
  filterOf,
  fxOfItem,
  isFilter,
  wearing,
} from "./catalog";
import { faceBoxOf } from "./face";

const picture = { width: 200, height: 100 };
const box = { originX: 80, originY: 30, width: 40, height: 50 };

describe("faceBoxOf", () => {
  it("puts the eyes a little above the center", () => {
    const eyes = [
      { x: 0.45, y: 0.5 },
      { x: 0.55, y: 0.5 },
    ] as const;
    const face = faceBoxOf({ box, eyes }, picture);
    expect(face).toMatchObject({ width: 0.2, height: 0.5, rotation: 0, aspect: 2 });
    expect(face.x + face.width / 2).toBeCloseTo(0.5);
    expect(face.y + face.height / 2).toBeCloseTo(0.56);
  });
  it("tilts with the eyes, whichever comes first", () => {
    const eyes = [
      { x: 0.55, y: 0.6 },
      { x: 0.45, y: 0.4 },
    ] as const;
    expect(faceBoxOf({ box, eyes }, picture).rotation).toBeCloseTo(45);
  });
  it("uses the box alone without eyes", () => {
    expect(faceBoxOf({ box, eyes: null }, picture)).toMatchObject({ x: 0.4, y: 0.3, rotation: 0 });
  });
});

describe("catalog", () => {
  it("puts glasses on the eyes, however the head leans", () => {
    const eyes = [
      { x: 0.45, y: 0.4 },
      { x: 0.55, y: 0.6 },
    ] as const;
    const face = faceBoxOf({ box, eyes }, picture);
    const { x, y, rotation } = placeAccessory(
      { x: 0, y: 0, ...picture },
      face,
      wearing(["glasses"])[0]!,
    );
    expect(x).toBeCloseTo(100);
    expect(y).toBeCloseTo(50);
    expect(rotation).toBeCloseTo(45);
  });
  it("ignores what it does not know", () => {
    expect(filterOf("nope")).toBeNull();
    expect(filterOf("bw")).toEqual({ name: "bw", params: {} });
    expect(wearing(["glasses", "nope"]).map(({ id }) => id)).toEqual(["glasses"]);
  });
});

describe("item effects", () => {
  it("names only what was just chosen", () => {
    const before = { filter: "warm", accessories: ["cat-ears"] };
    expect(
      chosenItems(before, { filter: "cool", accessories: ["cat-ears", "winter-hat"] }),
    ).toEqual(["winter-hat", "cool"]);
    expect(chosenItems(before, { filter: null, accessories: [] })).toEqual([]);
    expect(chosenItems(undefined, { filter: null, accessories: ["blush"] })).toEqual(["blush"]);
  });
  it("has an effect for every accessory and filter", () => {
    for (const { name } of [...ACCESSORIES, ...FILTERS]) expect(fxOfItem(name)).not.toBeNull();
    expect(fxOfItem("unknown")).toBeNull();
  });
  it("tells filters from accessories", () => {
    for (const { name } of FILTERS) expect(isFilter(name)).toBe(true);
    for (const { name } of ACCESSORIES) expect(isFilter(name)).toBe(false);
  });
});
