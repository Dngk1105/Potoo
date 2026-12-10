// Public API of modules/group-slot. Other modules import only from this file.
export { faceToFractions, maskStats, maskToRgba } from "./logic/mask";
export type { FaceFraction, MaskStats } from "./logic/mask";
export { runVision } from "./vision/run-vision";
export type { VisionDelegate, VisionInput, VisionResult } from "./vision/run-vision";
export { shotMask, warmUpSegmenter } from "./vision/segment";
export { GroupStage, type GroupStagePerson, type GroupStageProps } from "./ui/group-stage";
