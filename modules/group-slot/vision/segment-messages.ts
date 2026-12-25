import type { FaceFraction } from "../logic/mask";
import type { Found } from "./segmenter";

/** A picture for the segmenter worker. */
type FindRequest = { id: number; image: ImageData };

/** A live picture: only what is needed to lay over the video comes back. */
export type LiveRequest = {
  id: number;
  picture: ImageBitmap;
  /** Thumbnail the mask in use was made from; null to make a new mask whatever the picture shows. */
  since: Uint8ClampedArray | null;
  face: FaceFraction | null;
  alone: boolean;
  /** Where the person starts and ends, see `confidenceToAlpha`. */
  edge: readonly [number, number];
};

export type SegmentRequest = FindRequest | LiveRequest;

/** `alpha` is null when nothing moved since `since`: the mask in use still fits. */
export type LiveMask = { alpha: ImageBitmap | null; thumbnail: Uint8ClampedArray };

/** Its answer; null when the device cannot run the model. */
export type SegmentReply =
  { id: number; found: Found | null } | { id: number; live: LiveMask | null };
