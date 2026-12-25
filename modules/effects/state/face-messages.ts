import type { DetectedFace } from "../logic/face";

/** `picture` is null to only get the model ready. */
export type FaceRequest = { id: number; picture: ImageBitmap | null };

/** `ready` is false when the device cannot run the model there. Boxes are in pixels of the picture. */
export type FaceReply = { id: number; ready: boolean; faces: DetectedFace[]; ms: number };
