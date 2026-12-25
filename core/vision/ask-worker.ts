/** The worker broke, cannot start, or stopped answering. */
export const LOST = Symbol("worker lost");

// The first GPU picture on a slow phone takes seconds; past this the worker is taken as dead.
const REPLY_TIMEOUT_MS = 30_000;

type Numbered = { id: number };
/** Each kind of request, without its id. */
type WithoutId<T> = T extends Numbered ? Omit<T, "id"> : never;

/**
 * Questions and answers with one worker, started on the first question. Once it is lost it stays lost
 * and every open and later question gets LOST, so that the page can do the work itself.
 */
export function createAsker<Request extends Numbered, Reply extends Numbered>(start: () => Worker) {
  let worker: Worker | null | undefined;
  let nextId = 0;
  const waiting = new Map<number, (reply: Reply | typeof LOST) => void>();

  function drop() {
    worker?.terminate();
    worker = null;
    for (const answer of waiting.values()) answer(LOST);
    waiting.clear();
  }

  function open(): Worker | null {
    if (typeof Worker === "undefined") return null;
    try {
      const started = start();
      started.addEventListener("message", ({ data }: MessageEvent<Reply>) => {
        waiting.get(data.id)?.(data);
        waiting.delete(data.id);
      });
      started.addEventListener("error", drop);
      started.addEventListener("messageerror", drop);
      return started;
    } catch {
      return null;
    }
  }

  return {
    drop,
    isLost: () => worker === null,
    ask(question: WithoutId<Request>, transfer: Transferable[] = []): Promise<Reply | typeof LOST> {
      if (worker === undefined) worker = open();
      if (!worker) return Promise.resolve(LOST);
      const id = nextId;
      nextId += 1;
      const answer = new Promise<Reply | typeof LOST>((resolve) => {
        const timer = setTimeout(drop, REPLY_TIMEOUT_MS);
        waiting.set(id, (reply) => {
          clearTimeout(timer);
          resolve(reply);
        });
      });
      try {
        worker.postMessage({ ...question, id }, { transfer });
      } catch {
        drop();
      }
      return answer;
    },
  };
}
