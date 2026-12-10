import type { FrameManifest } from "@/core/contracts";

export const MAX_ROOM_MEMBERS = 4;

/** "per-person": each slot holds one shot of one person. "shared": one slot holds the whole group. */
export type StripMode = "per-person" | "shared";

/** Which shot fills a slot: the person who took it, in which round. */
export type ShotRef = {
  userId: string;
  round: number;
  /** Row in `shots`. Set by the server in finished strips; still there after `userId` is deleted. */
  shotId?: string;
};

/** Where a person stands, as fractions of the slot, so it fits any frame. */
export type LayerPlacement = {
  /** Center of the image: 0.5, 0.5 is the middle of the slot. */
  x: number;
  y: number;
  /** 1 means as large as the slot. */
  scale: number;
  /** Front row is drawn over the scene's foreground; within a row, array order decides. */
  row: "back" | "front";
  mirrored: boolean;
};

/** Shots keep the original pixels, so a filter is only a name plus numbers and can be removed. */
export type StripFilter = { name: string; params: Record<string, number> };

/** Face at capture time, as fractions of the shot. Rotation in degrees. */
export type FaceBox = { x: number; y: number; width: number; height: number; rotation: number };

/** Offset, scale and rotation (degrees) are relative to the layer's `face`. */
export type StripAccessory = {
  id: string;
  asset: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
};

export type StripLayer = {
  id: string;
  shot: ShotRef | null;
  placement: LayerPlacement;
  filter: StripFilter | null;
  /** Null until captured, or when no face was found. */
  face: FaceBox | null;
  accessories: StripAccessory[];
};

/** Images behind and in front of the group. Shared mode only. */
export type SlotScene = { background: string; foreground: string | null };

export type StripSlot = {
  /** Same order as `frame.slots`. */
  index: number;
  /** Round that fills this slot. Follows the shot when slots are swapped. */
  round: number;
  scene: SlotScene | null;
  layers: StripLayer[];
};

/** Position in frame pixels; rotation in degrees. */
type DecorBase = { id: string; x: number; y: number; rotation: number };

export type StripDecor =
  | (DecorBase & { kind: "text"; value: string; font: string; size: number; color: string })
  | (DecorBase & { kind: "sticker"; asset: string; scale: number });

/** Stored in `strips.canvas_json`. Every object has its own id so edits can be small operations. */
export type StripDoc = {
  version: 1;
  mode: StripMode;
  /** Copy of the frame, so the strip still opens after the original frame is deleted. */
  frame: FrameManifest;
  /** People in the session, in slot-filling order. */
  members: string[];
  rounds: number;
  slots: StripSlot[];
  decor: StripDecor[];
};
