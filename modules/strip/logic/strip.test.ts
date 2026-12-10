import { describe, expect, test } from "vitest";
import type { FrameManifest } from "@/core/contracts";
import type { StripDoc } from "../index";
import {
  buildRenderPlan,
  createDraft,
  fitDraft,
  isFrameValid,
  isPerPersonPlanValid,
  missingInRound,
  missingShots,
  nearestValidFrame,
  roundCount,
  shootersOfRound,
  swapSlots,
  swapTurns,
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

  test("nearestValidFrame picks the closest fit, more slots on a tie, null when none", () => {
    const frames = [{ slotCount: 2 }, { slotCount: 4 }, { slotCount: 6 }, { slotCount: 8 }];
    expect(nearestValidFrame(frames, 6, 4, "per-person")).toEqual({ slotCount: 8 });
    expect(nearestValidFrame(frames, 3, 3, "per-person")).toEqual({ slotCount: 6 });
    expect(nearestValidFrame(frames, 6, 5, "per-person")).toBeNull();
    expect(nearestValidFrame(frames, 6, 4, "shared")).toEqual({ slotCount: 6 });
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
    expect(next.slots.map((s) => s.round)).toEqual([2, 1, 2, 1]);
    expect(next.slots.map((s) => s.index)).toEqual([0, 1, 2, 3]);
    expect(next.slots[0]!.layers).toEqual(doc.slots[3]!.layers);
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
  test("draws shots, then the overlay, then decor; empty slots draw nothing", () => {
    const text = { id: "t1", kind: "text", x: 5, y: 6, rotation: 0, value: "Potoo" } as const;
    const sticker = { id: "s1", kind: "sticker", x: 1, y: 2, rotation: 9, scale: 2 } as const;
    const doc: StripDoc = {
      ...createDraft(frameOf(2), people(2)),
      decor: [
        { ...text, font: "Montserrat", size: 24, color: "#111111" },
        { ...sticker, asset: "stickers/star.png" },
      ],
    };
    const plan = buildRenderPlan(doc);
    expect(plan.width).toBe(600);
    expect(plan.commands.map((c) => c.kind)).toEqual([
      "image",
      "image",
      "overlay",
      "text",
      "sticker",
    ]);
    expect(plan.commands.slice(-2)).toEqual(doc.decor);
    const clip = doc.frame.slots[0]!;
    expect(plan.commands[0]).toMatchObject({ x: 10, y: 10, width: 90, height: 90, clip });

    const empty = {
      ...doc,
      slots: doc.slots.map((s) => ({ ...s, layers: [{ ...s.layers[0]!, shot: null }] })),
      decor: [],
    };
    expect(buildRenderPlan(empty).commands.map((c) => c.kind)).toEqual(["overlay"]);
  });

  test("shared slot draws background, back row, foreground, front row; people stand apart", () => {
    const draft = createDraft(frameOf(1), people(2), "shared");
    const [a, b] = draft.slots[0]!.layers;
    const back = { ...b!, placement: { ...b!.placement, row: "back" as const, scale: 0.5 } };
    const filter = { name: "warm", params: { amount: 0.4 } };
    const doc: StripDoc = {
      ...draft,
      slots: [
        {
          ...draft.slots[0]!,
          scene: { background: "bg.png", foreground: "fg.png" },
          layers: [{ ...a!, filter }, back],
        },
      ],
    };
    const { commands } = buildRenderPlan(doc);
    expect(commands.map((c) => c.kind)).toEqual(["scene", "image", "scene", "image", "overlay"]);
    expect(commands[0]).toMatchObject({ path: "bg.png" });
    expect(commands[1]).toMatchObject({ src: { userId: "b" }, cutOut: true });
    expect(commands[2]).toMatchObject({ path: "fg.png" });
    expect(commands[3]).toMatchObject({ src: { userId: "a" }, filter, mirrored: true });
  });
});

describe("fitDraft", () => {
  const saved = swapSlots(createDraft(frameOf(8), people(4)), 0, 3);

  test("keeps the saved draft for the same people, in any order", () => {
    expect(fitDraft(saved, frameOf(8), ["d", "c", "b", "a"], "per-person")).toBe(saved);
  });

  test("the fourth person leaving makes an 8-slot frame unusable", () => {
    expect(fitDraft(saved, frameOf(8), people(3), "per-person")).toBeNull();
  });

  test("other people: planned again, decor kept", () => {
    const decor = [
      { id: "s", kind: "sticker" as const, asset: "x", scale: 1, x: 1, y: 1, rotation: 0 },
    ];
    const doc = fitDraft({ ...saved, decor }, frameOf(8), people(2), "per-person");
    expect(doc).toEqual({ ...createDraft(frameOf(8), people(2)), decor });
  });

  test("nothing saved yet", () => {
    expect(fitDraft(null, frameOf(4), people(2), "per-person")).toEqual(
      createDraft(frameOf(4), people(2)),
    );
  });
});

describe("turns mode", () => {
  const draft = () => createDraft(frameOf(4), people(2), "turns");

  test("the frame must still share out evenly, with a round for every slot", () => {
    expect(isFrameValid(4, 2, "turns")).toBe(true);
    expect(isFrameValid(6, 4, "turns")).toBe(false);
    expect(roundCount(4, 2, "turns")).toBe(4);
  });

  test("slot i is shot in round i + 1 by member i % n, one person per round", () => {
    const doc = draft();
    expect(doc.rounds).toBe(4);
    expect(doc.slots.map(({ round }) => round)).toEqual([1, 2, 3, 4]);
    expect([1, 2, 3, 4].map((round) => shootersOfRound(doc, round))).toEqual([
      ["a"],
      ["b"],
      ["a"],
      ["b"],
    ]);
    expect(isPerPersonPlanValid(doc)).toBe(true);
  });

  test("a swap trades the people and keeps the order of the turns", () => {
    const swapped = swapTurns(draft(), 0, 1);
    expect(swapped.mode).toBe("turns");
    expect(swapped.slots.map(({ round }) => round)).toEqual([1, 2, 3, 4]);
    expect([1, 2, 3, 4].map((round) => shootersOfRound(swapped, round))).toEqual([
      ["b"],
      ["a"],
      ["a"],
      ["b"],
    ]);
    expect(swapped.slots[0]?.layers[0]?.shot).toEqual({ userId: "b", round: 1 });
    expect(isPerPersonPlanValid(swapped)).toBe(true);
  });

  test("in per-person mode everybody shoots in every round", () => {
    const doc = createDraft(frameOf(4), people(2), "per-person");
    expect(shootersOfRound(doc, 1)).toEqual(["a", "b"]);
  });
});
