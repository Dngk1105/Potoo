import type { FxShape } from "./shapes";
import type { AmbientSpec, ShowerSpec } from "./sky-messages";

export type Particle = {
  shape: FxShape;
  color: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  spin: number;
  angle: number;
  /** Seconds left; ambient ones live for ever. */
  life: number;
  ambient: boolean;
};

/** More than this and a phone drops frames. */
export const MAX_PARTICLES = 260;

const pick = <T>(list: readonly T[], random: () => number): T =>
  list[Math.floor(random() * list.length)]!;

export function ambientParticles(
  spec: AmbientSpec,
  width: number,
  height: number,
  random = Math.random,
): Particle[] {
  return Array.from({ length: Math.min(spec.count, 40) }, () => ({
    shape: pick(spec.shapes, random),
    color: pick(spec.colors, random),
    x: random() * width,
    y: random() * height,
    vx: (random() - 0.5) * 12,
    vy: 8 + random() * 14,
    r: 6 + random() * 8,
    spin: (random() - 0.5) * 0.8,
    angle: random() * Math.PI * 2,
    life: Infinity,
    ambient: true,
  }));
}

export function showerParticles(spec: ShowerSpec, width: number, random = Math.random): Particle[] {
  const fromPoint = spec.x !== undefined && spec.y !== undefined;
  return Array.from({ length: spec.count }, () => {
    const angle = random() * Math.PI * 2;
    const speed = 160 + random() * 260;
    return {
      shape: pick(spec.shapes, random),
      color: pick(spec.colors, random),
      x: fromPoint ? spec.x! : random() * width,
      y: fromPoint ? spec.y! : -20 - random() * 120,
      vx: fromPoint ? Math.cos(angle) * speed : (random() - 0.5) * 40,
      vy: fromPoint ? Math.sin(angle) * speed - 120 : 90 + random() * 120,
      r: 5 + random() * 7,
      spin: (random() - 0.5) * 6,
      angle,
      life: fromPoint ? 0.9 + random() * 0.5 : 2.4 + random() * 1.2,
      ambient: false,
    };
  });
}

const GRAVITY = 520;
const DRAG = 0.9;

/** Moves every particle `dt` seconds on and drops the ones that are done. */
export function step(particles: Particle[], dt: number, width: number, height: number): Particle[] {
  const kept: Particle[] = [];
  for (const p of particles) {
    p.angle += p.spin * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.ambient) {
      // Drift down and come back in at the top.
      p.vx += Math.sin(p.y / 60) * 0.4;
      if (p.y - p.r > height) p.y = -p.r;
      if (p.x < -p.r) p.x = width + p.r;
      if (p.x > width + p.r) p.x = -p.r;
      kept.push(p);
      continue;
    }
    p.vy += GRAVITY * dt * 0.35;
    p.vx *= DRAG ** (dt * 10);
    p.life -= dt;
    if (p.life > 0 && p.y - p.r < height) kept.push(p);
  }
  return kept;
}

/** Newest showers push the oldest out once there are too many. */
export function capped(particles: Particle[], limit = MAX_PARTICLES): Particle[] {
  if (limit <= 0) return [];
  if (particles.length <= limit) return particles;
  const ambient = particles.filter((p) => p.ambient);
  const showers = particles.filter((p) => !p.ambient);
  return [
    ...ambient.slice(0, limit),
    ...showers.slice(Math.max(0, showers.length - Math.max(0, limit - ambient.length))),
  ];
}

/** Fades out over the last half second. */
export const opacityOf = (p: Particle): number => (p.ambient ? 0.55 : Math.min(1, p.life * 2));
