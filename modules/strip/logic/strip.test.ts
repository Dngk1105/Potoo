import { describe, expect, test } from "vitest";
import type { FrameManifest } from "@/core/contracts";
import {
  buildRenderPlan,
  createDraft,
  isFrameValid,
  isPerPersonPlanValid,
  missingInRound,
  missingShots,
  roundCount,
  swapSlots,
  validFrames,
} from "../index";

const frameOf = (n: number): FrameManifest => ({
  version: 1,
  width: 600,
  height: 1800,
  overlay: `frames/${n}.png`,
  slots: Array.from({ length: n }, (_, i) => ({
    x: 10,
    y: 10 + i * 100,
    width: 90,
    height: 90,
    radius: 4,
  })),
});
const people = (n: number) => ["a", "b", "c", "d"].slice(0, n);

describe("frame validity in per-person mode", () => {
  const expected: Record<number, number[]> = {
    1: [2, 3, 4, 6, 8],
    2: [2, 4, 6, 8],
    3: [3, 6],
    4: [4, 8],
  };
  for (const [members, slots] of Object.entries(expected)) {
    test(`${members} people fit frames ${slots.join(", ")}`, () => {
      const n = Number(members);
      for (const slotCount of [2, 3, 4, 6, 8]) {
        expect(isFrameValid(slotCount, n, "per-person")).toBe(slots.includes(slotCount));
      }
    });
  }

  test("round count is slots divided by people; shared mode needs one round per slot", () => {
    expect(roundCount(8, 4, "per-person")).toBe(2);
    expect(roundCount(6, 3, "per-person")).toBe(2);
    expect(roundCount(4, 1, "per-person")).toBe(4);
    expect(roundCount(3, 4, "shared")).toBe(3);
    expect(() => roundCount(8, 3, "per-person")).toThrow(RangeError);
  });

  test("rejects an empty room, a fifth person and a bad slot count", () => {
    expect(isFrameValid(4, 0, "per-person")).toBe(false);
    expect(isFrameValid(4, 5, "shared")).toBe(false);
    expect(isFrameValid(0, 2, "shared")).toBe(false);
  });

  test("validFrames keeps frames that still fit after someone leaves", () => {
    const frames = [{ slotCount: 4 }, { slotCount: 6 }, { slotCount: 8 }];
    expect(validFrames(frames, 4, "per-person")).toEqual([{ slotCount: 4 }, { slotCount: 8 }]);
    expect(validFrames(frames, 3, "per-person")).toEqual([{ slotCount: 6 }]);
  });
});

describe("draft strip", () => {
  for (const members of [1, 2, 3, 4]) {
    for (const slots of [2, 3, 4, 6, 8]) {
      if (!isFrameValid(slots, members, "per-person")) continue;
      test(`${members} people, ${slots} slots: every round uses every person once`, () => {
        const doc = createDraft(frameOf(slots), people(members));
        expect(doc.rounds).toBe(slots / members);
        expect(doc.slots).toHaveLength(slots);
        expect(isPerPersonPlanValid(doc)).toBe(true);
        for (let round = 1; round <= doc.rounds; round++) {
          const who = doc.slots
            .filter((s) => s.layers[0]?.shot?.round === round)
            .map((s) => s.layers[0]!.shot!.userId);
          expect(new Set(who).size).toBe(members);
        }
      });
    }
  }

  test("4 people on 8 slots: round 1 fills slots 0-3, round 2 fills 4-7", () => {
    const doc = createDraft(frameOf(8), people(4));
    expect(doc.slots.map((s) => s.layers[0]!.shot)).toEqual([
      { userId: "a", round: 1 },
      { userId: "b", round: 1 },
      { userId: "c", round: 1 },
      { userId: "d", round: 1 },
      { userId: "a", round: 2 },
      { userId: "b", round: 2 },
      { userId: "c", round: 2 },
      { userId: "d", round: 2 },
    ]);
  });

  test("refuses to draft an invalid frame", () => {
    expect(() => createDraft(frameOf(8), people(3))).toThrow(RangeError);
  });

  test("shared mode puts the whole group in each slot", () => {
    const doc = createDraft(frameOf(3), people(4), "shared");
    expect(doc.rounds).toBe(3);
    expect(doc.slots.every((s) => s.layers.length === 4)).toBe(true);
    expect(doc.slots[1]!.layers.map((l) => l.shot!.round)).toEqual([2, 2, 2, 2]);
  });
});

describe("swapSlots", () => {
  test("exchanges two slots, keeps the plan valid and does not mutate the input", () => {
    const doc = createDraft(frameOf(4), people(2));
    const before = JSON.stringify(doc);
    const next = swapSlots(doc, 0, 3);
    expect(JSON.stringify(doc)).toBe(before);
    expect(next.slots[0]!.layers[0]!.shot).toEqual(doc.slots[3]!.layers[0]!.shot);
    expect(next.slots[3]!.layers[0]!.shot).toEqual(doc.slots[0]!.layers[0]!.shot);
    expect(isPerPersonPlanValid(next)).toBe(true);
  });

  test("same slot is a no-op; unknown slot and shared mode throw", () => {
    const doc = createDraft(frameOf(4), people(2));
    expect(swapSlots(doc, 1, 1)).toBe(doc);
    expect(() => swapSlots(doc, 0, 9)).toThrow(RangeError);
    expect(() => swapSlots(createDraft(frameOf(3), people(2), "shared"), 0, 1)).toThrow();
  });
});

describe("missing shots", () => {
  const doc = createDraft(frameOf(8), people(4));

  test("lists everything before any upload and nothing after all uploads", () => {
    expect(missingShots(doc, [])).toHaveLength(8);
    const all = doc.slots.map((s) => s.layers[0]!.shot!);
    expect(missingShots(doc, all)).toEqual([]);
  });

  test("names who is missing in a round so the host can ask for a retake", () => {
    const uploaded = [
      { userId: "a", round: 1 },
      { userId: "b", round: 1 },
      { userId: "d", round: 1 },
    ];
    expect(missingInRound(doc, 1, uploaded)).toEqual(["c"]);
    expect(missingInRound(doc, 2, uploaded)).toEqual(["a", "b", "c", "d"]);
  });
});

describe("render plan", () => {
  test("draws shots, then the overlay, then text decor; empty slots draw nothing", () => {
    const doc = {
      ...createDraft(frameOf(2), people(2)),
      decor: [{ id: "t1", kind: "text" as const, x: 5, y: 6, value: "Potoo" }],
    };
    const plan = buildRenderPlan(doc);
    expect(plan.width).toBe(600);
    expect(plan.commands.map((c) => c.kind)).toEqual(["image", "image", "overlay", "text"]);

    const empty = {
      ...doc,
      slots: doc.slots.map((s) => ({ ...s, layers: [{ ...s.layers[0]!, shot: null }] })),
      decor: [],
    };
    expect(buildRenderPlan(empty).commands.map((c) => c.kind)).toEqual(["overlay"]);
  });
});
