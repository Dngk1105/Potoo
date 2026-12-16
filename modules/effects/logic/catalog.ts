import type { PersonLook } from "@/core/contracts";
import type { FxLook } from "@/core/fx";
import type { StripAccessory, StripFilter } from "@/modules/strip";
import { translate } from "@/core/i18n/translate";

/** Names `canvasFilter` in modules/strip knows. */
export const FILTERS = [
  { name: "bw", label: translate("studio.catalog.filters.bw") },
  { name: "warm", label: translate("studio.catalog.filters.warm") },
  { name: "cool", label: translate("studio.catalog.filters.cool") },
  { name: "pop", label: translate("studio.catalog.filters.pop") },
  { name: "bright", label: translate("studio.catalog.filters.bright") },
] as const;

export type Accessory = Omit<StripAccessory, "id"> & { name: string; label: string };

function accessory(name: string, label: string, y: number, scale: number): Accessory {
  return { name, label, asset: `/effects/${name}.svg`, x: 0, y, scale, rotation: 0 };
}

/** Pictures are in public/effects, square. Eyes are at y -0.12 (see `faceBoxOf`). */
export const ACCESSORIES: readonly Accessory[] = [
  accessory("cat-ears", translate("studio.catalog.accessories.catEars"), -0.65, 1.5),
  accessory("bunny-ears", translate("studio.catalog.accessories.bunnyEars"), -0.95, 1.4),
  accessory("winter-hat", translate("studio.catalog.accessories.winterHat"), -0.8, 1.5),
  accessory("party-hat", translate("studio.catalog.accessories.partyHat"), -0.95, 1),
  accessory("glasses", translate("studio.catalog.accessories.glasses"), -0.12, 1),
  accessory("sunglasses", translate("studio.catalog.accessories.sunglasses"), -0.1, 1.05),
  accessory("blush", translate("studio.catalog.accessories.blush"), 0.12, 1),
];

/** A person's look the way modules/group-slot wants it. */
export const lookForStage = (look: PersonLook = NO_LOOK) => ({
  filter: filterOf(look.filter),
  accessories: wearing(look.accessories),
  anchor: look.anchor ?? null,
  alone: look.alone ?? false,
});

export const NO_LOOK: PersonLook = { filter: null, accessories: [] };

export const filterOf = (name: string | null | undefined): StripFilter | null =>
  FILTERS.some((filter) => filter.name === name) ? { name: name!, params: {} } : null;

/** Accessories by name, ready for a strip layer. Unknown names are left out. */
export function wearing(names: readonly string[]): StripAccessory[] {
  return ACCESSORIES.filter(({ name }) => names.includes(name)).map(
    ({ name, asset, x, y, scale, rotation }) => ({ id: name, asset, x, y, scale, rotation }),
  );
}

const SNOW = ["#ffffff", "#bfdbfe", "#60a5fa"];
const PARTY = ["#f472b6", "#facc15", "#38bdf8", "#a78bfa"];
const SUNNY = ["#fbbf24", "#fb923c", "#fde68a"];
const SWEET = ["#fb7185", "#f9a8d4", "#fda4af"];

/** Shown on screen when someone chooses the item, never in the photo. Keyed by item name. */
const ITEM_FX: Readonly<Record<string, FxLook>> = {
  "winter-hat": { shapes: ["snow", "diamond"], colors: SNOW },
  "party-hat": { shapes: ["ribbon", "star", "balloon"], colors: PARTY },
  "cat-ears": { shapes: ["heart", "dot"], colors: SWEET },
  "bunny-ears": { shapes: ["heart", "star"], colors: SWEET },
  glasses: { shapes: ["star", "dot"], colors: ["#38bdf8", "#a78bfa", "#ffffff"] },
  sunglasses: { shapes: ["sun", "star"], colors: SUNNY },
  blush: { shapes: ["heart"], colors: SWEET },
  warm: { shapes: ["sun", "dot"], colors: SUNNY },
  cool: { shapes: ["snow", "bubble"], colors: SNOW },
  pop: { shapes: ["star", "ribbon"], colors: PARTY },
  bright: { shapes: ["star"], colors: ["#fde047", "#ffffff"] },
  bw: { shapes: ["dot", "ring"], colors: ["#ffffff", "#9ca3af", "#1f2937"] },
};

export const fxOfItem = (name: string): FxLook | null => ITEM_FX[name] ?? null;

/** Items in `after` that were not in `before`: the ones whose effect should show now. */
export function chosenItems(before: PersonLook | undefined, after: PersonLook): string[] {
  const added = after.accessories.filter((name) => !before?.accessories.includes(name));
  const filter = after.filter && after.filter !== before?.filter ? [after.filter] : [];
  return [...added, ...filter];
}

/** Whether a name is a filter (one at a time) rather than an accessory. */
export const isFilter = (name: string): boolean => FILTERS.some((filter) => filter.name === name);
