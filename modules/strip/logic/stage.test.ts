import { describe, expect, it } from "vitest";
import { createDraft, fitDraft } from "./doc";
import { arrange, bringForward, placePerson, setScene, soloSlot, standsAt } from "./stage";
import type { FaceBox, LayerPlacement } from "./types";

const slot = { x: 100, y: 0, width: 400, height: 400, radius: 0 };
const placement: LayerPlacement = { x: 0.5, y: 0.5, scale: 1, row: "front", mirrored: false };
const face = (height: number, x = 0.4): FaceBox => ({
  x,
  y: 0.3,
  width: 0.2,
  height,
  rotation: 0,
  aspect: 16 / 9,
});
const frame = {
  version: 1 as const,
  width: 600,
  height: 900,
  overlay: "frame.png",
  slots: [slot, { ...slot, y: 450 }],
};
const draft = (count = 2) => createDraft(frame, ["a", "b", "c", "d"].slice(0, count), "shared");

describe("placePerson", () => {
  it("makes every head the same size, near or far from the camera", () => {
    const near = placePerson(slot, placement, face(0.6));
    const far = placePerson(slot, placement, face(0.2));
    expect(near.height * 0.6).toBeCloseTo(100);
    expect(far.height * 0.2).toBeCloseTo(100);
  });
  it("puts the face on the spot, also mirrored", () => {
    const off = face(0.2, 0.1); // center at 0.2
    const plain = placePerson(slot, placement, off);
    expect(plain.x + 0.2 * plain.width).toBeCloseTo(300);
    const mirrored = placePerson(slot, { ...placement, mirrored: true }, off);
    expect(mirrored.x + 0.8 * mirrored.width).toBeCloseTo(300);
  });
  it("never shows where the camera cuts the body off", () => {
    const close = placePerson(slot, { ...placement, y: 0.3 }, face(0.6));
    expect(close.y + close.height * 0.94).toBeCloseTo(400);
    const behind = placePerson(slot, { ...placement, y: 0.3, row: "back" }, face(0.6));
    expect(behind.y + behind.height * 0.94).toBeCloseTo(352);
  });
  it("leaves someone where the host put them, and says where their face is", () => {
    const high = { ...placement, y: 0.2, lifted: true };
    expect(standsAt(slot, high, face(0.6)).y).toBeCloseTo(0.2);
    // Not put there by the host: standing on the floor, lower than asked for.
    expect(standsAt(slot, { ...high, lifted: false }, face(0.6)).y).toBeGreaterThan(0.3);
  });
});

describe("arranging people", () => {
  const placeOf = (doc: ReturnType<typeof draft>, index: number, userId: string) =>
    doc.slots[index]!.layers.find(({ shot }) => shot!.userId === userId)!.placement;

  it("moves a person in every slot, within limits", () => {
    const doc = arrange(draft(), "a", { x: 3, y: 0 });
    expect(placeOf(doc, 0, "a")).toMatchObject({ x: 0.92, y: 0.15 });
    expect(placeOf(doc, 1, "a")).toEqual(placeOf(doc, 0, "a"));
    expect(placeOf(doc, 0, "b")).toEqual(placeOf(draft(), 0, "b"));
  });
  it("brings a person forward", () => {
    const doc = bringForward(draft(), "a");
    expect(doc.slots[1]!.layers.map(({ shot }) => shot!.userId)).toEqual(["b", "a"]);
  });
  it("keeps the scenes when somebody comes in", () => {
    const scene = { background: "/day.svg", foreground: null };
    const doc = fitDraft(setScene(draft(2), 1, scene), frame, ["a", "b", "c"], "shared")!;
    expect(doc.slots.map((one) => one.scene)).toEqual([null, scene]);
    expect(doc.slots[0]!.layers).toHaveLength(3);
  });
});

describe("soloSlot", () => {
  it("is one slot, dressed as people are now", () => {
    const doc = soloSlot(draft(), 1, (id) => (id === "a" ? { anchor: face(0.3) } : {}))!;
    expect(doc.frame).toMatchObject({ width: 400, height: 400, overlay: "" });
    expect(doc.slots).toHaveLength(1);
    expect(doc.slots[0]!.layers[0]!.anchor).toEqual(face(0.3));
    expect(soloSlot(draft(), 5, () => ({}))).toBeNull();
  });
});
