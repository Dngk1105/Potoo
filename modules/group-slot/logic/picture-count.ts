/** What was last drawn of a video, by the browser's count of pictures shown. */
export type Seen = { pictures: number; at: number; counts: boolean };

export const NOTHING_SEEN: Seen = { pictures: -1, at: -Infinity, counts: true };

/** A count that stands still this long is either a frozen video or a browser that does not count. */
const STANDS_STILL_MS = 500;

/** Whether the video still shows the picture drawn last, so that cutting it again would be for nothing. */
export const isSamePicture = (seen: Seen, pictures: number, now: number): boolean =>
  seen.counts && pictures > 0 && pictures === seen.pictures && now - seen.at < STANDS_STILL_MS;

/** After drawing. A count that did not move is not believed again until it does. */
export const seeNow = (seen: Seen, pictures: number, now: number): Seen => ({
  pictures,
  at: now,
  counts: pictures !== seen.pictures,
});
