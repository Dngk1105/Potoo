/** A missing browser clock must not interrupt the action being observed. */
export function performanceTime(): number | null {
  try {
    const value = performance.now();
    return Number.isFinite(value) && value >= 0 ? value : null;
  } catch {
    return null;
  }
}

export function elapsedPerformanceTime(start: number | null): number | null {
  if (start === null) return null;
  const end = performanceTime();
  if (end === null || end < start) return null;
  return end - start;
}
