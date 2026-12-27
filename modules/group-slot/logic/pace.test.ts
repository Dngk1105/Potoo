import { describe, expect, it } from "vitest";
import { FIRST_PACE, nextTurn, paceAfter, type Pace } from "./pace";

function after(pace: Pace, ms: number, times: number, people = 4): Pace {
  let next: Pace = { ...pace, started: true };
  for (let i = 0; i < times; i++) next = paceAfter(next, { ms, now: 0, people, skipped: false });
  return next;
}

describe("paceAfter", () => {
  it("keeps picture and mask together on a fast device", () => {
    expect(after(FIRST_PACE, 12, 20).free).toBe(false);
  });
  it("lets the picture go on its own on a phone with four people, not with one", () => {
    expect(after(FIRST_PACE, 40, 5).free).toBe(true);
    expect(after(FIRST_PACE, 40, 5, 1).free).toBe(false);
  });
  it("does not change over one slow answer, nor flip back at once", () => {
    expect(after(after(FIRST_PACE, 12, 20), 60, 1).free).toBe(false);
    expect(after(after(FIRST_PACE, 40, 20), 25, 60).free).toBe(true);
    expect(after(after(FIRST_PACE, 40, 20), 8, 60).free).toBe(false);
  });
  it("does not judge a laptop by the start of the model", () => {
    const first = paceAfter(FIRST_PACE, { ms: 3000, now: 0, people: 4, skipped: false });
    expect(after(first, 12, 3).free).toBe(false);
  });
  it("lets the model work at most 40% of the time", () => {
    const { nextAt } = paceAfter(FIRST_PACE, { ms: 40, now: 1000, people: 4, skipped: false });
    expect(nextAt).toBe(1060);
  });
  it("does not take a look at somebody still for the speed of the model", () => {
    const slow = after(FIRST_PACE, 40, 10);
    expect(paceAfter(slow, { ms: 3, now: 0, people: 4, skipped: true })).toMatchObject({
      costMs: slow.costMs,
      free: true,
    });
  });
});

describe("nextTurn", () => {
  it("is whoever waited longest, new people first", () => {
    const looked = new Map([
      ["an", 30],
      ["binh", 10],
    ]);
    expect(nextTurn(looked, ["an", "binh"])).toBe("binh");
    expect(nextTurn(looked, ["an", "binh", "chi"])).toBe("chi");
    expect(nextTurn(looked, [])).toBeNull();
  });
});
