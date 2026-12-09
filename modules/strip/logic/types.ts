import type { FrameManifest } from "@/core/contracts";

export const MAX_ROOM_MEMBERS = 4;

/** "per-person": each slot holds one shot of one person. "shared": one slot holds the whole group. */
export type StripMode = "per-person" | "shared";

/** Which shot fills a slot: the person who took it, in which round. */
export type ShotRef = { userId: string; round: number };

export type StripLayer = {
  id: string;
  shot: ShotRef | null;
};

export type StripSlot = {
  /** Same order as `frame.slots`. */
  index: number;
  layers: StripLayer[];
};

export type StripDecor = {
  id: string;
  kind: "text" | "sticker";
  x: number;
  y: number;
  value: string;
};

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
