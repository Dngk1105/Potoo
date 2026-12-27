export type RequestOperation =
  | "room_join"
  | "session_start"
  | "round_start"
  | "shot_upload"
  | "shot_record"
  | "session_read"
  | "strip_read";

export type RequestOutcome =
  "ok" | "http_4xx" | "http_5xx" | "http_other" | "network_error" | "cancelled" | "response_error";

const MAX_DURATION = 3_600_000;
const MAX_IN_FLIGHT = 10;
const SEND_TIMEOUT_MS = 10_000;
let inFlight = 0;

function serverTimings(response?: Response): {
  serverTotalMs?: number;
  databaseRoundtripMs?: number;
  storageRoundtripMs?: number;
} {
  const header = response?.headers.get("server-timing");
  if (!header || header.length > 2048) return {};
  const values = new Map<string, number>();
  for (const part of header.split(",")) {
    const match = /^\s*(server|db|storage);dur=(\d{1,7}(?:\.\d{1,3})?)\s*$/.exec(part);
    if (!match) continue;
    const value = Number(match[2]);
    if (value > MAX_DURATION || values.has(match[1])) return {};
    values.set(match[1], value);
  }
  const server = values.get("server");
  if (server === undefined) return {};
  const database = values.get("db");
  const storage = values.get("storage");
  return {
    serverTotalMs: server,
    ...(database === undefined ? {} : { databaseRoundtripMs: database }),
    ...(storage === undefined ? {} : { storageRoundtripMs: storage }),
  };
}

export function responseOutcome(status: number): RequestOutcome {
  if (status >= 200 && status < 300) return "ok";
  if (status >= 400 && status < 500) return "http_4xx";
  if (status >= 500 && status < 600) return "http_5xx";
  return "http_other";
}

/** Observations are best-effort and must never delay or interrupt an action. */
export function startRequestTiming(operation: RequestOperation) {
  let start: number;
  try {
    start = performance.now();
  } catch {
    return () => {};
  }
  let finished = false;
  return (outcome: RequestOutcome, response?: Response) => {
    if (finished) return;
    finished = true;
    let release = () => {};
    try {
      const clientTotalMs = performance.now() - start;
      if (!Number.isFinite(clientTotalMs) || clientTotalMs < 0 || clientTotalMs > MAX_DURATION)
        return;
      if (inFlight >= MAX_IN_FLIGHT) return;
      const controller = new AbortController();
      let active = true;
      const timeout = setTimeout(() => {
        controller.abort();
        release();
      }, SEND_TIMEOUT_MS);
      inFlight += 1;
      release = () => {
        if (!active) return;
        active = false;
        clearTimeout(timeout);
        inFlight -= 1;
      };
      void fetch("/api/performance/request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ operation, outcome, clientTotalMs, ...serverTimings(response) }),
        keepalive: true,
        signal: controller.signal,
      })
        .catch(() => {})
        .finally(release);
    } catch {
      // Measurement failures do not affect the user's action.
      release();
    }
  };
}
