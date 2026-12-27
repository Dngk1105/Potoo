import type { RoomEventPayloads, Unsubscribe } from "@/core/contracts";
import { reportPerformance } from "@/core/adapters";
import { shootersOfRound, shotKey, type ShotLook } from "@/modules/strip";
import { maskPath, type LoadedSession } from "../data/session";
import { roundWaitMs } from "../logic/round-wait";
import { BETWEEN_MS, POSE_MS, stageOf, type ShotCommand, type Stage } from "../logic/stage";

type StartShot = RoomEventPayloads["START_SHOT"];

export type BoothSnapshot = {
  stage: Stage;
  session: LoadedSession | null;
  /** By `shotKey`. */
  shotUrls: Readonly<Record<string, string>>;
  /** By `shotKey`, in "shared" mode. */
  maskUrls: Readonly<Record<string, string>>;
  /** The camera was off when the photo was taken. */
  cameraMissed: boolean;
  retrying: boolean;
};

export type CapturedShot = {
  image: Blob;
  /** In "shared" mode: which part of the image is the person. */
  mask: Blob | null;
  look: ShotLook;
};

export type BoothRunOptions = {
  sessionId: string;
  /** This device's person. */
  userId: string;
  countdownSeconds: number;
  isHost: () => boolean;
  /** Everybody of the session has the booth open. */
  isEveryoneHere: () => boolean;
  fetchSession: () => Promise<LoadedSession>;
  fetchShotUrls: (paths: string[]) => Promise<Record<string, string>>;
  capture: (isShared: boolean) => Promise<CapturedShot | null>;
  /** True when the shot is recorded on the server. */
  send: (
    shot: { round: number; attempt: number } & CapturedShot,
    signal: AbortSignal,
  ) => Promise<boolean>;
  startShot: (payload: StartShot) => Promise<void>;
  onStartShot: (listener: (payload: StartShot) => void) => Unsubscribe;
  /** Someone's shot arrived, or the room changed. */
  onNews: (listener: () => void) => Unsubscribe;
  announceShot: (round: number) => void;
  /** The session is over, one way or the other. */
  onOver: () => void;
};

const TICK_MS = 100;
const POLL_MS = 3000;
/** How long the host's device waits for people who are slow to open the booth. */
const ARRIVE_MS = 12_000;

export type BoothRun = ReturnType<typeof createBoothRun>;

/**
 * Runs one session on one device. Rounds follow each other by themselves: the host's device starts
 * each one, every device takes its own photo, and the server says when a round is complete.
 */
export function createBoothRun(options: BoothRunOptions) {
  const { sessionId, countdownSeconds } = options;
  let session: LoadedSession | null = null;
  let command: ShotCommand | null = null;
  let waiting: { round: number; attempt: number; expectedAt: number } | null = null;
  let failedRound: number | null = null;
  let failedStart: { round: number; requestId: string } | null = null;
  let starting = false;
  let betweenSince: number | null = null;
  let refreshing: Promise<void> | null = null;
  let refreshAgain = false;
  let shotTimer: ReturnType<typeof setTimeout> | undefined;
  /** Aborted when a newer command or the end makes the current shot pointless. */
  let current = new AbortController();
  let snapshot: BoothSnapshot = {
    stage: { kind: "loading" },
    session: null,
    shotUrls: {},
    maskUrls: {},
    cameraMissed: false,
    retrying: false,
  };
  const urlByPath: Record<string, string> = {};
  const listeners = new Set<() => void>();

  function set(change: Partial<BoothSnapshot>) {
    snapshot = { ...snapshot, ...change };
    for (const listener of listeners) listener();
  }
  const stageNow = () =>
    stageOf({ session, command, failedRound, countdownSeconds, now: Date.now() });

  // Starting rounds ------------------------------------------------------------------------------
  const startRound = (round: number, retry: boolean, requestId = crypto.randomUUID()) =>
    options.startShot({
      sessionId,
      requestId,
      round,
      delayMs: POSE_MS + countdownSeconds * 1000,
      ...(retry && { retry: true }),
    });
  async function startNext(round: number) {
    starting = true;
    const requestId = crypto.randomUUID();
    try {
      await startRound(round, false, requestId);
      if (failedStart?.round === round) failedStart = null;
    } catch {
      // Already started (this device was reloaded), or no network: retry is the way out.
      if (command?.round !== round) {
        failedRound = round;
        failedStart = { round, requestId };
      }
      void refresh();
    } finally {
      starting = false;
    }
  }

  function tick() {
    const stage = stageNow();
    if (JSON.stringify(stage) !== JSON.stringify(snapshot.stage)) set({ stage });
    if (stage.kind !== "between") {
      betweenSince = null;
      return;
    }
    betweenSince ??= Date.now();
    const waited = Date.now() - betweenSince;
    const rested = waited >= (options.isEveryoneHere() ? BETWEEN_MS : ARRIVE_MS);
    if (rested && options.isHost() && !starting) void startNext(stage.round);
  }

  // Session from the server ----------------------------------------------------------------------
  async function loadUrls(paths: string[]) {
    const unknown = paths.filter((path) => !(path in urlByPath));
    if (unknown.length === 0) return;
    // Without addresses the slots stay empty a little longer; the rounds go on.
    Object.assign(urlByPath, await options.fetchShotUrls(unknown).catch(() => ({})));
  }
  function measureWait(loaded: LoadedSession) {
    if (!waiting) return;
    const duration = roundWaitMs({
      doc: loaded.doc,
      shots: loaded.shots,
      paths: loaded.paths,
      status: loaded.status,
      ...waiting,
      observedAt: performance.now(),
    });
    if (duration === null) return;
    // The final session read includes the finished strip; this is not server-only build time.
    if (waiting.round === loaded.rounds && loaded.status === "done" && loaded.stripId !== null) {
      reportPerformance("strip_ready_ms", duration);
    }
    waiting = null;
    reportPerformance("round_wait_ms", duration);
  }
  async function load() {
    const loaded = await options.fetchSession();
    measureWait(loaded);
    const ended = loaded.status !== "running" && session?.status !== loaded.status;
    const isShared = loaded.doc.mode === "shared";
    await loadUrls([...loaded.paths, ...(isShared ? loaded.paths.map(maskPath) : [])]);
    session = loaded;
    const urlsOf = (pathOf: (path: string) => string) =>
      Object.fromEntries(
        loaded.shots.flatMap((shot, index) => {
          const url = urlByPath[pathOf(loaded.paths[index]!)];
          return url ? [[shotKey(shot), url]] : [];
        }),
      );
    set({
      session: loaded,
      shotUrls: urlsOf((path) => path),
      maskUrls: isShared ? urlsOf(maskPath) : {},
    });
    tick();
    if (!ended) return;
    current.abort();
    clearTimeout(shotTimer);
    options.onOver();
  }
  /** Calls during a read share one more read after it. */
  function refresh(): Promise<void> {
    if (refreshing) {
      refreshAgain = true;
      return refreshing;
    }
    refreshing = (async () => {
      do {
        refreshAgain = false;
        await load().catch(() => {}); // the poll tries again
      } while (refreshAgain);
    })().finally(() => {
      refreshing = null;
    });
    return refreshing;
  }

  // Taking the photo -----------------------------------------------------------------------------
  async function shoot({ round, attempt }: ShotCommand, signal: AbortSignal) {
    if (!session) await refresh();
    if (!session || signal.aborted) return;
    // In "turns" the others only watch; the round waits for one shot.
    if (!shootersOfRound(session.doc, round).includes(options.userId)) return;
    const shot = await options.capture(session.doc.mode === "shared");
    if (signal.aborted) return;
    set({ cameraMissed: shot === null });
    if (shot && (await options.send({ round, attempt, ...shot }, signal)))
      options.announceShot(round);
    void refresh();
  }
  function onStartShot(payload: StartShot) {
    if (payload.sessionId !== sessionId) return;
    const attempt = payload.attempt ?? 1;
    if (command?.round === payload.round && command.attempt === attempt) return;
    const next = { round: payload.round, attempt, shootAt: Date.now() + payload.delayMs };
    command = next;
    waiting = { round: payload.round, attempt, expectedAt: performance.now() + payload.delayMs };
    failedRound = null;
    failedStart = null;
    current.abort();
    current = new AbortController();
    const { signal } = current;
    clearTimeout(shotTimer);
    shotTimer = setTimeout(() => void shoot(next, signal), payload.delayMs);
    set({ cameraMissed: false });
    // A round taken again starts without its old shots.
    void refresh();
    tick();
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void): Unsubscribe {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    start(): () => void {
      const unsubscribers = [
        options.onStartShot(onStartShot),
        options.onNews(() => void refresh()),
      ];
      const ticker = setInterval(tick, TICK_MS);
      const poll = setInterval(() => {
        if (!session || session.status === "running") void refresh();
      }, POLL_MS);
      void refresh();
      return () => {
        clearInterval(ticker);
        clearInterval(poll);
        clearTimeout(shotTimer);
        waiting = null;
        current.abort();
        // Not taken yet: when started again, the same command counts as new.
        if (command && command.shootAt > Date.now()) command = null;
        for (const unsubscribe of unsubscribers) unsubscribe();
      };
    },
    /** Host, when stuck. False when the server refused. */
    async retry(): Promise<boolean> {
      const stage = stageNow();
      if (stage.kind !== "stuck") return false;
      set({ retrying: true });
      try {
        // Reuse the failed requestId so an idempotent reissue does not burn a retry attempt.
        const savedId = failedStart?.round === stage.round ? failedStart.requestId : undefined;
        await startRound(stage.round, false, savedId).catch(() => startRound(stage.round, true));
        failedStart = null;
        return true;
      } catch {
        return false;
      } finally {
        set({ retrying: false });
        void refresh();
      }
    },
  };
}
