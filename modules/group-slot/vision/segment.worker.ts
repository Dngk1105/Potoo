/*
 * Runs the person segmenter off the main thread. The first GPU picture compiles shaders and blocks
 * whatever thread it runs on for seconds; on the page that froze the lobby and swallowed toasts.
 */
import { segmenterIn } from "./segmenter";
import type { SegmentReply, SegmentRequest } from "./segment-messages";

const findPerson = segmenterIn("worker");

addEventListener("message", (event: MessageEvent<SegmentRequest>) => {
  const { id, image } = event.data;
  void findPerson(image)
    .catch(() => null)
    .then((found) => {
      const reply: SegmentReply = { id, found };
      postMessage(reply, { transfer: found ? [found.values.buffer] : [] });
    })
    // Never leave the page waiting.
    .catch(() => postMessage({ id, found: null } satisfies SegmentReply));
});
