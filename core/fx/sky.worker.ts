import type { SkyMessage } from "./sky-messages";
/// <reference lib="webworker" />
// Draws the effect layer off the main thread, so particles never take frames from the call.
import { drawShape } from "./shapes";
import {
  ambientParticles,
  capped,
  MAX_PARTICLES,
  opacityOf,
  showerParticles,
  step,
  type Particle,
} from "./sky-physics";

let pen: OffscreenCanvasRenderingContext2D | null = null;
let canvas: OffscreenCanvas | null = null;
let width = 0;
let height = 0;
let ratio = 1;
let maxParticles = MAX_PARTICLES;
let particles: Particle[] = [];
let paused = false;
let running = false;
let last = 0;

const nextFrame = (draw: (now: number) => void) =>
  typeof requestAnimationFrame === "function"
    ? requestAnimationFrame(draw)
    : setTimeout(() => draw(performance.now()), 16);

function draw(now: number) {
  if (!pen || !canvas || paused || particles.length === 0) {
    running = false;
    pen?.clearRect(0, 0, canvas?.width ?? 0, canvas?.height ?? 0);
    return;
  }
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  particles = step(particles, dt, width, height);
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.clearRect(0, 0, canvas.width, canvas.height);
  for (const p of particles) {
    pen.setTransform(ratio, 0, 0, ratio, p.x * ratio, p.y * ratio);
    pen.rotate(p.angle);
    pen.globalAlpha = opacityOf(p);
    drawShape(pen, p.shape, p.r, p.color);
  }
  nextFrame(draw);
}

function wake() {
  if (running || paused) return;
  running = true;
  last = performance.now();
  nextFrame(draw);
}

function resize(w: number, h: number, r: number) {
  width = w;
  height = h;
  ratio = r;
  if (!canvas) return;
  canvas.width = Math.round(w * r);
  canvas.height = Math.round(h * r);
}

addEventListener("message", ({ data }: MessageEvent<SkyMessage>) => {
  switch (data.type) {
    case "start":
      canvas = data.canvas;
      pen = canvas.getContext("2d");
      resize(data.width, data.height, data.ratio);
      break;
    case "size":
      resize(data.width, data.height, data.ratio);
      break;
    case "ambient":
      particles = capped(
        [
          ...particles.filter((p) => !p.ambient),
          ...(data.spec ? ambientParticles(data.spec, width, height) : []),
        ],
        maxParticles,
      );
      break;
    case "shower":
      particles = capped([...particles, ...showerParticles(data.spec, width)], maxParticles);
      break;
    case "limit":
      maxParticles = data.maxParticles;
      particles = capped(particles, maxParticles);
      break;
    case "pause":
      paused = data.paused;
      break;
  }
  wake();
});
