import "server-only";

function now(): number | null {
  try {
    const value = performance.now();
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

function elapsed(start: number | null): number | null {
  const end = now();
  if (start === null || end === null) return null;
  const duration = end - start;
  return duration >= 0 && duration <= 3_600_000 ? duration : null;
}

/** Only fixed labels and numeric durations are sent in the response. */
export function createServerTiming() {
  const start = now();
  let database: number | null = null;
  let storage: number | null = null;
  return {
    async database<T>(action: () => PromiseLike<T>): Promise<T> {
      const before = now();
      try {
        return await action();
      } finally {
        const duration = elapsed(before);
        if (duration !== null) database = (database ?? 0) + duration;
      }
    },
    async storage<T>(action: () => PromiseLike<T>): Promise<T> {
      const before = now();
      try {
        return await action();
      } finally {
        const duration = elapsed(before);
        if (duration !== null) storage = (storage ?? 0) + duration;
      }
    },
    finish(response: Response): Response {
      try {
        const total = elapsed(start);
        if (total === null) return response;
        const parts = [`server;dur=${total.toFixed(2)}`];
        if (database !== null && database <= 3_600_000) parts.push(`db;dur=${database.toFixed(2)}`);
        if (storage !== null && storage <= 3_600_000)
          parts.push(`storage;dur=${storage.toFixed(2)}`);
        response.headers.append("Server-Timing", parts.join(", "));
      } catch {
        // An unavailable timing header must not change the response.
      }
      return response;
    },
  };
}
