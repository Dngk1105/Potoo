// Public API of modules/strip. Other modules import only from this file.
export {
  deleteStrip,
  fetchOwnStrips,
  fetchRoomStrips,
  fetchStrip,
  saveStrip,
  saveStripDoc,
  type ListedStrip,
  type OpenedStrip,
} from "./data/strip-api";
export { isFrameValid, nearestValidFrame, roundCount, validFrames } from "./logic/frame";
export {
  createDraft,
  fitDraft,
  isPerPersonPlanValid,
  missingInRound,
  missingShots,
  shootersOfRound,
  swapSlots,
  swapTurns,
} from "./logic/doc";
export { applyEdit, type StripEdit } from "./logic/edit";
export { buildRenderPlan } from "./logic/render";
export type { DrawCommand } from "./logic/render";
export { canSharePictures, sharePng, stripPng } from "./ui/share-strip";
export { StripView, shotKey, type StripViewProps } from "./ui/strip-view";
export { MAX_ROOM_MEMBERS } from "./logic/types";
export type {
  FaceBox,
  LayerPlacement,
  ShotLook,
  ShotRef,
  SlotScene,
  StripAccessory,
  StripDecor,
  StripDoc,
  StripFilter,
  StripLayer,
  StripMode,
  StripSlot,
} from "./logic/types";
export { canvasFilter } from "./logic/filter";
export { arrange, bringForward, setScene, soloSlot, standsAt } from "./logic/stage";
export { canvasOf, maskToAlpha, paintCutOut } from "./ui/cut-out";
export { loadImage, type Picture } from "./ui/picture";
export { applyLooks, placeAccessory, placeShot } from "./logic/shot";
export {
  isValidCanvasJson,
  MAX_CANVAS_AREA,
  MAX_CANVAS_JSON_BYTES,
  MAX_CANVAS_SIDE,
} from "./logic/validate";
export {
  canvasToPng,
  downloadBlob,
  IncompleteStripError,
  drawStrip,
  paint,
  safeCanvasSize,
  type DrawStripOptions,
  type ResolvedShotRef,
  type StripImageSource,
} from "./ui/draw-strip";
