import { describe, expect, it } from "vitest";
import { ambientParticles, capped, MAX_PARTICLES, showerParticles, step } from "./sky-physics";

const look = { shapes: ["snow"] as const, colors: ["#fff"] };
const fixed = () => 0.5;

describe("sky physics", () => {
  it("brings drifting shapes back in at the top", () => {
    const [p] = ambientParticles({ ...look, count: 1 }, 100, 100, fixed);
    p!.y = 200;
    expect(step([p!], 0.01, 100, 100)[0]!.y).toBeLessThan(0);
  });
  it("lets a shower end", () => {
    const shower = showerParticles({ ...look, count: 5, x: 50, y: 50 }, 100, fixed);
    let left = shower;
    for (let i = 0; i < 100; i++) left = step(left, 0.05, 1000, 1000);
    expect(left).toEqual([]);
  });
  it("drops the oldest shower shapes first, never the drifting ones", () => {
    const ambient = ambientParticles({ ...look, count: 10 }, 100, 100, fixed);
    const old = showerParticles({ ...look, count: MAX_PARTICLES }, 100, fixed);
    const fresh = showerParticles({ ...look, count: 5 }, 100, fixed);
    const kept = capped([...ambient, ...old, ...fresh]);
    expect(kept).toHaveLength(MAX_PARTICLES);
    expect(kept.filter((p) => p.ambient)).toHaveLength(10);
    expect(kept.slice(-5)).toEqual(fresh);
  });
});
