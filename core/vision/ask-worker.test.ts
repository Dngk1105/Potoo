import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAsker, LOST } from "./ask-worker";

type Question = { id: number; word: string };
type Answer = { id: number; word: string };

class FakeWorker extends EventTarget {
  asked: Question[] = [];
  terminate = vi.fn();
  postMessage(question: Question) {
    this.asked.push(question);
  }
  reply(data: Answer) {
    this.dispatchEvent(new MessageEvent("message", { data }));
  }
}

let worker: FakeWorker;
const start = vi.fn(() => worker as unknown as Worker);

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("Worker", FakeWorker);
  worker = new FakeWorker();
  start.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("createAsker", () => {
  it("gives each question its own answer, whatever the order", async () => {
    const asker = createAsker<Question, Answer>(start);
    const first = asker.ask({ word: "a" });
    const second = asker.ask({ word: "b" });
    worker.reply({ id: worker.asked[1]!.id, word: "B" });
    worker.reply({ id: worker.asked[0]!.id, word: "A" });
    expect(await first).toMatchObject({ word: "A" });
    expect(await second).toMatchObject({ word: "B" });
    expect(start).toHaveBeenCalledTimes(1);
  });

  it("hands every open and later question back when the worker breaks", async () => {
    const asker = createAsker<Question, Answer>(start);
    const open = asker.ask({ word: "a" });
    worker.dispatchEvent(new Event("error"));
    expect(await open).toBe(LOST);
    expect(await asker.ask({ word: "b" })).toBe(LOST);
    expect(asker.isLost()).toBe(true);
    expect(worker.terminate).toHaveBeenCalled();
  });

  it("takes a worker that never answers as lost", async () => {
    const asker = createAsker<Question, Answer>(start);
    const open = asker.ask({ word: "a" });
    vi.advanceTimersByTime(30_000);
    expect(await open).toBe(LOST);
  });

  it("does not start again when it cannot start", async () => {
    start.mockImplementationOnce(() => {
      throw new Error("no worker");
    });
    const asker = createAsker<Question, Answer>(start);
    expect(await asker.ask({ word: "a" })).toBe(LOST);
    expect(await asker.ask({ word: "b" })).toBe(LOST);
    expect(start).toHaveBeenCalledTimes(1);
  });
});
