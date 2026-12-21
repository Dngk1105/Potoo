import { reportPerformance } from "@/core/adapters";

const SAMPLE_INTERVAL_MS = 10_000;

/** Samples face-detection latency, not the time to render a complete effect frame. */
export function createEffectSampler(startedAt: number) {
  let nextSampleAt = startedAt + SAMPLE_INTERVAL_MS;
  return (at: number, duration: number) => {
    if (at < nextSampleAt) return;
    nextSampleAt = at + SAMPLE_INTERVAL_MS;
    reportPerformance("face_detect_ms", duration);
  };
}
