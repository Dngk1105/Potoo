import type { FaceReply, FaceRequest } from "./face-messages";
/* Finds faces off the main thread: four people wearing something kept a phone's page busy all the time. */
import { detectorHere } from "./face-detector";

const detector = detectorHere();

async function answer({ id, picture }: FaceRequest): Promise<FaceReply> {
  const nothing = { id, faces: [], ms: 0 };
  if (!(await detector.warmUp())) return { ...nothing, ready: false };
  if (!picture) return { ...nothing, ready: true };
  const detected = await detector.detect(picture);
  return detected ? { id, ready: true, ...detected } : { ...nothing, ready: false };
}

addEventListener("message", ({ data }: MessageEvent<FaceRequest>) => {
  void answer(data)
    .catch((): FaceReply => ({ id: data.id, ready: false, faces: [], ms: 0 }))
    .then((reply) => {
      data.picture?.close();
      postMessage(reply);
    });
});
