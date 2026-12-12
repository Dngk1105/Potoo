import type { FrameManifest } from "@/core/contracts";
import { spotsFor } from "./stage";
import { isFrameValid, roundCount } from "./frame";
import type { LayerPlacement, ShotRef, StripDoc, StripLayer, StripSlot } from "./types";

function layerId(slotIndex: number, layerIndex: number): string {
  return `slot-${slotIndex}-layer-${layerIndex}`;
}

function newLayer(id: string, shot: ShotRef, placement: Partial<LayerPlacement>): StripLayer {
  return {
    id,
    shot,
    placement: { x: 0.5, y: 0.5, scale: 1, row: "front", mirrored: false, ...placement },
    filter: null,
    face: null,
    accessories: [],
  };
}

/**
 * Plans who fills which slot. Per-person mode: slot i belongs to member `i % n` in
 * round `floor(i / n) + 1`, so every round uses every member exactly once.
 */
export function planShots(slotCount: number, members: readonly string[]): ShotRef[] {
  return Array.from({ length: slotCount }, (_, index) => ({
    userId: members[index % members.length]!,
    round: Math.floor(index / members.length) + 1,
  }));
}

/** "turns": slot i belongs to member `i % n`, in round i + 1, so the slots go in order. */
function planTurns(slotCount: number, members: readonly string[]): ShotRef[] {
  return Array.from({ length: slotCount }, (_, index) => ({
    userId: members[index % members.length]!,
    round: index + 1,
  }));
}

function ownSlots(shots: readonly ShotRef[]): StripSlot[] {
  return shots.map((shot, index) => ({
    index,
    round: shot.round,
    scene: null,
    layers: [newLayer(layerId(index, 0), shot, {})],
  }));
}

/** Empty strip for the lobby preview: every slot is planned but has no shot yet. */
export function createDraft(
  frame: FrameManifest,
  members: readonly string[],
  mode: StripDoc["mode"] = "per-person",
): StripDoc {
  const slotCount = frame.slots.length;
  const rounds = roundCount(slotCount, members.length, mode);
  const slots: StripSlot[] = slotsFor(mode, frame, members);
  return { version: 1, mode, frame, members: [...members], rounds, slots, decor: [] };
}

/**
 * The draft to show and to start with: the saved one if it was made for exactly these people,
 * otherwise a fresh one that keeps the decor. Null when the frame does not suit them.
 */
export function fitDraft(
  saved: StripDoc | null,
  frame: FrameManifest,
  members: readonly string[],
  mode: StripDoc["mode"],
): StripDoc | null {
  if (!isFrameValid(frame.slots.length, members.length, mode)) return null;
  if (!saved) return createDraft(frame, members, mode);
  const samePeople =
    saved.members.length === members.length &&
    members.every((member) => saved.members.includes(member));
  if (samePeople && saved.mode === mode && saved.slots.length === frame.slots.length) return saved;
  const fresh = createDraft(frame, members, mode);
  const isSame = saved.mode === mode && saved.slots.length === fresh.slots.length;
  const sceneOf = (index: number) => (isSame ? (saved.slots[index]?.scene ?? null) : null);
  return {
    ...fresh,
    slots: fresh.slots.map((slot, index) => ({ ...slot, scene: sceneOf(index) })),
    decor: saved.decor,
  };
}

function slotsFor(
  mode: StripDoc["mode"],
  frame: FrameManifest,
  members: readonly string[],
): StripSlot[] {
  if (mode === "per-person") return ownSlots(planShots(frame.slots.length, members));
  if (mode === "turns") return ownSlots(planTurns(frame.slots.length, members));
  return frame.slots.map((_, index) => ({
    index,
    round: index + 1,
    scene: null,
    layers: members.map((userId, layer) =>
      newLayer(
        layerId(index, layer),
        { userId, round: index + 1 },
        { ...spotsFor(members.length)[layer], mirrored: true },
      ),
    ),
  }));
}

/** Swaps what fills two slots; layers keep their id, filter and accessories. Returns a new doc. */
export function swapSlots(doc: StripDoc, a: number, b: number): StripDoc {
  if (a === b) return doc;
  const slotA = doc.slots.find((slot) => slot.index === a);
  const slotB = doc.slots.find((slot) => slot.index === b);
  if (!slotA || !slotB) throw new RangeError(`Unknown slot ${a} or ${b}`);
  if (doc.mode === "shared")
    throw new Error("Slots can only be swapped when each holds one person");
  const fill = (slot: StripSlot, from: StripSlot): StripSlot => ({
    ...slot,
    round: from.round,
    layers: from.layers,
  });
  return {
    ...doc,
    slots: doc.slots.map((slot) => {
      if (slot === slotA) return fill(slot, slotB);
      if (slot === slotB) return fill(slot, slotA);
      return slot;
    }),
  };
}

/**
 * `swapSlots` for a draft in "turns" mode. The round belongs to the place in the strip (the slots
 * are shot in order), so only the people trade.
 */
export function swapTurns(doc: StripDoc, a: number, b: number): StripDoc {
  const swapped = swapSlots({ ...doc, mode: "per-person" }, a, b);
  return {
    ...swapped,
    mode: doc.mode,
    slots: swapped.slots.map((slot) => ({
      ...slot,
      round: slot.index + 1,
      layers: slot.layers.map((layer) => ({
        ...layer,
        shot: layer.shot && { ...layer.shot, round: slot.index + 1 },
      })),
    })),
  };
}

/** Shots the doc still needs, given the shots already uploaded. */
export function missingShots(doc: StripDoc, uploaded: readonly ShotRef[]): ShotRef[] {
  const have = new Set(uploaded.map((s) => `${s.round}:${s.userId}`));
  const missing = new Map<string, ShotRef>();
  for (const slot of doc.slots) {
    for (const { shot } of slot.layers) {
      if (shot && !have.has(`${shot.round}:${shot.userId}`)) {
        missing.set(`${shot.round}:${shot.userId}`, shot);
      }
    }
  }
  return [...missing.values()].sort(
    (x, y) => x.round - y.round || x.userId.localeCompare(y.userId),
  );
}

/** Missing shots of one round, to tell the host whom to ask for a retake. */
export function missingInRound(
  doc: StripDoc,
  round: number,
  uploaded: readonly ShotRef[],
): string[] {
  return missingShots(doc, uploaded)
    .filter((shot) => shot.round === round)
    .map((shot) => shot.userId);
}

/** True when each (round, member) pair is used exactly once: the invariant swaps must keep. */
export function isPerPersonPlanValid(doc: StripDoc): boolean {
  if (doc.mode === "shared") return true;
  const seen = new Set<string>();
  for (const slot of doc.slots) {
    const shot = slot.layers[0]?.shot;
    if (!shot) return false;
    const key = `${shot.round}:${shot.userId}`;
    if (seen.has(key) || !doc.members.includes(shot.userId)) return false;
    seen.add(key);
  }
  return seen.size === (doc.mode === "turns" ? doc.slots.length : doc.members.length * doc.rounds);
}

/** Who takes a shot in `round`: everybody in "per-person", one person in "turns". */
export function shootersOfRound(doc: StripDoc, round: number): string[] {
  const shooters = doc.slots.flatMap(({ layers }) =>
    layers.flatMap(({ shot }) => (shot?.round === round ? [shot.userId] : [])),
  );
  return [...new Set(shooters)];
}
