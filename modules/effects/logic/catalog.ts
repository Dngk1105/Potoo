import type { PersonLook } from "@/core/contracts";
import type { StripAccessory, StripFilter } from "@/modules/strip";

/** Names `canvasFilter` in modules/strip knows. */
export const FILTERS = [
  { name: "bw", label: "Đen trắng" },
  { name: "warm", label: "Ấm" },
  { name: "cool", label: "Lạnh" },
  { name: "pop", label: "Rực rỡ" },
  { name: "bright", label: "Sáng" },
] as const;

export type Accessory = Omit<StripAccessory, "id"> & { name: string; label: string };

function accessory(name: string, label: string, y: number, scale: number): Accessory {
  return { name, label, asset: `/effects/${name}.svg`, x: 0, y, scale, rotation: 0 };
}

/** Pictures are in public/effects, square. Eyes are at y -0.12 (see `faceBoxOf`). */
export const ACCESSORIES: readonly Accessory[] = [
  accessory("cat-ears", "Tai mèo", -0.65, 1.5),
  accessory("bunny-ears", "Tai thỏ", -0.95, 1.4),
  accessory("winter-hat", "Mũ len", -0.8, 1.5),
  accessory("party-hat", "Mũ tiệc", -0.95, 1),
  accessory("glasses", "Kính tròn", -0.12, 1),
  accessory("sunglasses", "Kính râm", -0.1, 1.05),
  accessory("blush", "Má hồng", 0.12, 1),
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
