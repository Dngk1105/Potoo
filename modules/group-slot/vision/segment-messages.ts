import type { Found } from "./segmenter";

/** A picture for the segmenter worker. */
export type SegmentRequest = { id: number; image: ImageData };

/** Its answer; `found` is null when the device cannot run the model. */
export type SegmentReply = { id: number; found: Found | null };
