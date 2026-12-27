import { describe, expect, it } from "vitest";
import { createDraft } from "@/modules/strip";
import { roundWaitMs } from "./round-wait";

const doc = createDraft(
  {
    version: 1,
    width: 600,
    height: 900,
    overlay: "",
    slots: [{ x: 0, y: 0, width: 600, height: 900, radius: 0 }],
  },
  ["a", "b"],
  "shared",
);
const input = {
  doc,
  round: 1,
  attempt: 2,
  expectedAt: 100,
  observedAt: 400,
  status: "running" as const,
  shots: [
    { userId: "a", round: 1 },
    { userId: "b", round: 1 },
  ],
  paths: ["sessions/s/1-2/a.jpg", "sessions/s/1-2/b.jpg"],
};

describe("roundWaitMs", () => {
  it("measures the local wait only after all shots for the current attempt appear", () => {
    expect(roundWaitMs(input)).toBe(300);
    expect(roundWaitMs({ ...input, observedAt: 100 })).toBe(0);
    expect(roundWaitMs({ ...input, observedAt: 99 })).toBeNull();
  });

  it("accepts legacy paths only for the first attempt", () => {
    const paths = ["sessions/s/1/a.jpg", "sessions/s/1/b.jpg"];
    expect(roundWaitMs({ ...input, attempt: 1, paths })).toBe(300);
    expect(roundWaitMs({ ...input, attempt: 2, paths })).toBeNull();
  });

  it("rejects missing, stale and cancelled shots", () => {
    expect(roundWaitMs({ ...input, shots: input.shots.slice(0, 1) })).toBeNull();
    expect(roundWaitMs({ ...input, paths: ["sessions/s/1-1/a.jpg", input.paths[1]!] })).toBeNull();
    expect(roundWaitMs({ ...input, status: "cancelled" })).toBeNull();
    expect(roundWaitMs({ ...input, round: 99 })).toBeNull();
    expect(roundWaitMs({ ...input, observedAt: Number.NaN })).toBeNull();
  });
});
