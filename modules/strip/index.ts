// Public API of modules/strip. Other modules import only from this file.
export { isFrameValid, roundCount, validFrames } from "./logic/frame";
export {
  createDraft,
  isPerPersonPlanValid,
  missingInRound,
  missingShots,
  planShots,
  swapSlots,
} from "./logic/doc";
export { buildRenderPlan } from "./logic/render";
export type { DrawCommand } from "./logic/render";
export { MAX_ROOM_MEMBERS } from "./logic/types";
export type {
  ShotRef,
  StripDecor,
  StripDoc,
  StripLayer,
  StripMode,
  StripSlot,
} from "./logic/types";
