import { describe, expect, it } from "vitest";
import { createDraft } from "./doc";
import { applyEdit } from "./edit";
import type { StripDecor } from "./types";

const slot = { x: 0, y: 0, width: 100, height: 100, radius: 0 };
const frame = { version: 1 as const, width: 200, height: 400, overlay: "", slots: [slot, slot] };
const doc = createDraft(frame, ["an", "binh"]);
const text: StripDecor = {
  id: "t",
  kind: "text",
  x: 100,
  y: 200,
  rotation: 0,
  value: "Hi",
  font: "serif",
  size: 20,
  color: "black",
};

describe("applyEdit", () => {
  it("swaps two slots", () => {
    const people = applyEdit(doc, { type: "swap-slots", a: 0, b: 1 }).slots.map(
      ({ layers }) => layers[0]?.shot?.userId,
    );
    expect(people).toEqual(["binh", "an"]);
  });

  it("keeps slot round order when swapping a turns draft, and moves rounds on a finished strip (G22)", () => {
    const turnsDraft = createDraft(frame, ["an", "binh"], "turns");
    const swappedDraft = applyEdit(turnsDraft, { type: "swap-slots", a: 0, b: 1 });
    expect(swappedDraft.slots.map((s) => s.round)).toEqual([1, 2]);
    expect(swappedDraft.slots.map((s) => s.layers[0]?.shot)).toEqual([
      { userId: "binh", round: 1 },
      { userId: "an", round: 2 },
    ]);

    const finished = {
      ...turnsDraft,
      slots: turnsDraft.slots.map((s, i) => ({
        ...s,
        layers: s.layers.map((l) => ({
          ...l,
          shot: l.shot ? { ...l.shot, shotId: `shot-${i}` } : null,
        })),
      })),
    };
    const swappedFinished = applyEdit(finished, { type: "swap-slots", a: 0, b: 1 });
    expect(swappedFinished.slots.map((s) => s.round)).toEqual([2, 1]);
  });

  it("adds, changes and removes decor without touching the original", () => {
    const added = applyEdit(doc, { type: "add-decor", item: text });
    const changed = applyEdit(added, { type: "update-decor", id: "t", change: { value: "Yo" } });
    const removed = applyEdit(changed, { type: "remove-decor", id: "t" });
    expect(added.decor).toEqual([text]);
    expect(changed.decor).toEqual([{ ...text, value: "Yo" }]);
    expect(removed.decor).toEqual([]);
    expect(doc.decor).toEqual([]);
  });

  it("keeps decor on the strip", () => {
    const added = applyEdit(doc, { type: "add-decor", item: text });
    const moved = applyEdit(added, {
      type: "update-decor",
      id: "t",
      change: { x: -50, y: 999 },
    });
    expect(moved.decor[0]).toMatchObject({ x: 0, y: 400 });
  });

  it("changes nothing when the decor is gone", () => {
    expect(applyEdit(doc, { type: "update-decor", id: "gone", change: { x: 1 } }).decor).toEqual(
      [],
    );
    expect(applyEdit(doc, { type: "remove-decor", id: "gone" }).decor).toEqual([]);
  });

  it("moves decor along to a frame of another size", () => {
    const added = applyEdit(doc, { type: "add-decor", item: text });
    const bigger = { ...frame, width: 400, height: 800 };
    const next = applyEdit(added, { type: "set-frame", frame: bigger });
    expect(next.frame).toBe(bigger);
    expect(next.decor[0]).toMatchObject({ x: 200, y: 400, size: 40 });
    expect(next.slots).toBe(added.slots);
  });

  it("refuses a frame with another number of slots", () => {
    expect(() => applyEdit(doc, { type: "set-frame", frame: { ...frame, slots: [slot] } })).toThrow(
      RangeError,
    );
  });
});
