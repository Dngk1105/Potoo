import type {
  MediaSource,
  PersonLook,
  RoomBus,
  RoomEventPayloads,
  RoomParticipant,
  RoomPlace,
  RoomPort,
  RoomPresence,
  Unsubscribe,
} from "@/core/contracts";
import { reportPerformance } from "@/core/adapters";
import type { RoomInfo } from "../data/room-info";
import type { MediaElements } from "./media-elements";
import { moveTo, UNKNOWN_PRESENCE, withAgain, withReady } from "../logic/presence";
import {
  createDevices,
  DEVICES_OFF,
  type Device,
  type DeviceErrors,
  type DevicesState,
  type DeviceStatus,
} from "./devices";

/**
 * `lost`: LiveKit gave up; tried again every few seconds. `replaced`: the same person joined from
 * another device. `gone`: no longer a member of the room.
 */
export type CallStatus = "connecting" | "connected" | "lost" | "replaced" | "gone";

export type RoomSnapshot = {
  status: CallStatus;
  info: RoomInfo;
  /** People connected right now, oneself included. */
  online: ReadonlySet<string>;
  presence: Readonly<Record<string, RoomPresence>>;
  /** People with a live camera, oneself included. */
  withVideo: ReadonlySet<string>;
  /** People whose picture a worker machine is making, so screens redraw when it starts or stops. */
  withProcessed: ReadonlySet<string>;
  devices: Readonly<Record<Device, DeviceStatus>>;
  deviceErrors: DeviceErrors;
  /** Which camera is in use, and how many the browser sees. */
  camera: Pick<DevicesState, "facing" | "cameras">;
};

/** How late a START_SHOT is still worth taking: the others wait this long for a shot (booth). */
const LATE_SHOT_MS = 10_000;
// FX are decoration: a few a second is plenty, and more would crowd the data channel.
const FX_PER_SECOND = 2;

/** How often to look for what nobody announces: see `poll`. */
const POLL_MS = 4000;

type StartShot = RoomEventPayloads["START_SHOT"];

export type RoomConnectionOptions = {
  userId: string;
  initialInfo: RoomInfo;
  room: RoomPort;
  bus: RoomBus;
  mediaSource: MediaSource;
  elements: MediaElements;
  /** Null when the user is no longer in the room. */
  fetchInfo: () => Promise<RoomInfo | null>;
};

export type RoomConnection = ReturnType<typeof createRoomConnection>;

/**
 * Everything that must survive moving between lobby, gallery and studio: the LiveKit connection,
 * camera, mic, who is here, where they are and whether they are READY. React only reads snapshots.
 */
export function createRoomConnection({
  userId,
  initialInfo,
  room,
  bus,
  mediaSource,
  elements,
  fetchInfo,
}: RoomConnectionOptions) {
  let snapshot: RoomSnapshot = {
    status: "connecting",
    info: initialInfo,
    online: new Set(),
    presence: { [userId]: UNKNOWN_PRESENCE },
    withVideo: new Set(),
    withProcessed: new Set(),
    devices: DEVICES_OFF.status,
    deviceErrors: {},
    camera: { facing: DEVICES_OFF.facing, cameras: DEVICES_OFF.cameras },
  };
  const listeners = new Set<() => void>();
  const arrivalListeners = new Set<(names: string[]) => void>();
  const shotListeners = new Set<(payload: StartShot) => void>();
  let lastShot: { payload: StartShot; at: number } | null = null;
  let fxSent: number[] = [];
  /** Grows on every start and stop, so answers to an earlier run are ignored. */
  let run = 0;
  let reloading: Promise<void> | null = null;
  let reloadAgain = false;

  function set(change: Partial<RoomSnapshot>) {
    snapshot = { ...snapshot, ...change };
    for (const listener of listeners) listener();
  }
  const isConnected = () => snapshot.status === "connected";
  const own = () => snapshot.presence[userId] ?? UNKNOWN_PRESENCE;

  // Presence -----------------------------------------------------------------------------------
  function sendPresence(ask = false) {
    if (!isConnected()) return;
    void bus.send({ type: "PRESENCE", payload: { ...own(), ask } }).catch(() => {});
  }
  function setOwnPresence(next: RoomPresence) {
    const { place, readyVersion, look } = own();
    if (next.place === place && next.readyVersion === readyVersion && next.look === look) return;
    set({ presence: { ...snapshot.presence, [userId]: next } });
    sendPresence();
  }

  // Room data ----------------------------------------------------------------------------------
  async function load() {
    const currentRun = run;
    try {
      const info = await fetchInfo();
      if (run !== currentRun) return;
      if (info) {
        // Polling mostly brings the same thing again; that is no reason to render.
        if (JSON.stringify(info) !== JSON.stringify(snapshot.info)) set({ info });
        if (info.status === "ended") {
          devices.stopAll();
          await room.leave();
        }
        return;
      }
      set({ status: "gone" });
      devices.stopAll();
      await room.leave();
    } catch {
      // Keep what we have; the next ROOM_CHANGED or reconnect reads again.
    }
  }
  /** Calls that arrive during a read share one more read after it, so none shows stale data. */
  function reload(): Promise<void> {
    if (reloading) {
      reloadAgain = true;
      return reloading;
    }
    reloading = (async () => {
      do {
        reloadAgain = false;
        await load();
      } while (reloadAgain);
    })().finally(() => {
      reloading = null;
    });
    return reloading;
  }

  // Participants and tracks --------------------------------------------------------------------
  function onlyOnline(
    presence: RoomSnapshot["presence"],
    online: ReadonlySet<string>,
  ): RoomSnapshot["presence"] {
    return Object.fromEntries(
      Object.entries(presence).filter(([id]) => id === userId || online.has(id)),
    );
  }
  function onParticipants() {
    if (!isConnected()) return;
    const online = new Set(room.participants().map((p: RoomParticipant) => p.identity));
    if (online.size === 0) {
      const status = room.wasReplaced() ? "replaced" : "lost";
      // The other device needs the camera. Merely lost, our devices stay on: we will be back.
      if (status === "replaced") devices.stopAll();
      set({ status, online, presence: onlyOnline(snapshot.presence, online) });
      // Kicked, or the room was closed? Only the database knows.
      void reload();
      return;
    }
    const arrived = [...online].filter((id) => !snapshot.online.has(id));
    // On our own arrival everybody looks new; that is nothing to announce.
    const announce = snapshot.online.size > 0;
    const left = [...snapshot.online].some((id) => !online.has(id));
    if (arrived.length > 0 || left)
      set({ online, presence: onlyOnline(snapshot.presence, online) });
    if (arrived.length > 0) sendPresence();
    // Reconnected or role update with the same people: ask for presence missed while away.
    else if (!left) sendPresence(true);
    // Names of newcomers, and a possible new host.
    void reload().then(() => {
      const names = snapshot.info.members
        .filter((member) => arrived.includes(member.userId))
        .map((member) => member.name);
      if (announce && names.length > 0) for (const tell of arrivalListeners) tell(names);
    });
  }
  function onTracks() {
    const videos = room.remoteTracks();
    const processed = room.processedTracks?.() ?? [];
    elements.sync(videos, room.remoteAudioTracks(), processed);
    const withProcessed = new Set(processed.map((track) => track.participantIdentity));
    const processedSame =
      withProcessed.size === snapshot.withProcessed.size &&
      [...withProcessed].every((id) => snapshot.withProcessed.has(id));
    if (!processedSame) set({ withProcessed });
    const withVideo = new Set(videos.map((track) => track.participantIdentity));
    if (devices.stream("camera")) withVideo.add(userId);
    const same =
      withVideo.size === snapshot.withVideo.size &&
      [...withVideo].every((id) => snapshot.withVideo.has(id));
    if (!same) set({ withVideo });
  }

  // Devices ------------------------------------------------------------------------------------
  const devices = createDevices({
    mediaSource,
    onState: ({ status, errors, facing, cameras }) =>
      set({ devices: status, deviceErrors: errors, camera: { facing, cameras } }),
    onStream(device, stream) {
      if (device === "camera") {
        elements.setLocal(userId, stream, devices.facing() === "user");
        onTracks();
        if (!stream && own().readyVersion !== null)
          setOwnPresence({ ...own(), readyVersion: null });
      }
      // Stopping a published track takes it off LiveKit (core/adapters/real/realtime.ts).
      if (stream) publish(device);
    },
  });
  function publish(device: Device) {
    const track = devices.stream(device)?.getTracks()[0];
    if (track && isConnected()) void room.publishTrack(track).catch(() => {});
  }

  // Connection ---------------------------------------------------------------------------------
  async function connect() {
    const currentRun = run;
    const started = performance.now();
    let joined = false;
    set({ status: "connecting" });
    try {
      await room.join({ roomId: initialInfo.id });
      if (run !== currentRun) return;
      joined = true;
      const connectedAt = performance.now();
      reportPerformance("room_connect_result", 1);
      reportPerformance("room_connect_ms", connectedAt - started);
      set({ status: "connected" });
      onParticipants();
      onTracks();
      publish("camera");
      publish("mic");
      sendPresence(true);
    } catch {
      if (run !== currentRun) return;
      if (!joined) reportPerformance("room_connect_result", 0);
      set({ status: "lost" });
      // Blocked, kicked or room closed look the same as no network here; the database knows.
      await reload();
    }
  }

  function poll() {
    const { info, status, online } = snapshot;
    if (status === "lost" && info.status !== "ended") void connect();
    if (status !== "connected") return;
    // Somebody whose connection was not up yet missed it the first time, READY included.
    if (online.size > 1) sendPresence();
    const letsPeopleIn = info.hostId === userId && info.settings.approveJoins;
    // The server takes people out who stay away too long.
    const someoneAway = info.members.some((member) => !online.has(member.userId));
    if (letsPeopleIn || someoneAway) void reload();
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void): Unsubscribe {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    /** Join and keep going until the returned function is called. Can be started again. */
    start(): () => void {
      run++;
      const unsubscribers = [
        room.onParticipantsChanged(onParticipants),
        room.onRemoteTracksChanged(onTracks),
        bus.on("ROOM_CHANGED", () => void reload()),
        bus.on("START_SHOT", (payload) => {
          lastShot = { payload, at: Date.now() };
          for (const listener of shotListeners) listener(payload);
        }),
        bus.on("PRESENCE", ({ ask, ...presence }, sender) => {
          set({ presence: { ...snapshot.presence, [sender.identity]: presence } });
          if (ask) sendPresence();
        }),
      ];
      const pollTimer = setInterval(poll, POLL_MS);
      void connect();
      return () => {
        run++;
        clearInterval(pollTimer);
        for (const unsubscribe of unsubscribers) unsubscribe();
        devices.stopAll();
        elements.clear();
        void room.leave().catch(() => {});
        set({
          status: "connecting",
          online: new Set(),
          withVideo: new Set(),
          withProcessed: new Set(),
          presence: { [userId]: { ...own(), readyVersion: null } },
        });
      };
    },
    /** Someone else came into the call. */
    onArrival(listener: (names: string[]) => void): Unsubscribe {
      arrivalListeners.add(listener);
      return () => arrivalListeners.delete(listener);
    },
    /** After `lost`, without waiting for the next try. */
    rejoin: () => void connect(),
    goTo: (place: RoomPlace) => setOwnPresence(moveTo(own(), place)),
    setReady: (ready: boolean) =>
      setOwnPresence(withReady(own(), ready, snapshot.info.boothVersion)),
    /** At the end of a session: want another one with the same booth. */
    setAgain: (again: boolean) =>
      setOwnPresence(withAgain(own(), again, snapshot.info.boothVersion)),
    /** Own filter and accessories; everyone in the call sees them. */
    setLook: (look: PersonLook) => setOwnPresence({ ...own(), look }),
    startDevice: devices.start,
    stopDevice: devices.stop,
    /** Front camera to back one and back; false when it stayed as it was. */
    switchCamera: devices.switchCamera,
    dismissDeviceErrors: devices.dismissError,
    /** For shots: the camera at full size, or undefined when it is off. */
    cameraTrack: () => devices.stream("camera")?.getVideoTracks()[0],
    /** Host: remind someone to press READY. */
    nudge: (target: string) =>
      void bus.send({ type: "NUDGE", payload: { userId: target } }).catch(() => {}),
    /** The host reminds this person. */
    onNudge: (listener: () => void): Unsubscribe =>
      bus.on("NUDGE", (payload, sender) => {
        if (payload.userId === userId && sender.identity === snapshot.info.hostId) listener();
      }),
    /** Tell everyone this device shows an effect. At most two a second; losing one is fine. */
    sendFx(name: string) {
      const now = Date.now();
      fxSent = fxSent.filter((at) => now - at < 1000);
      if (fxSent.length >= FX_PER_SECOND || !isConnected()) return;
      fxSent.push(now);
      void bus.send({ type: "FX", payload: { name } }, { lossy: true }).catch(() => {});
    },
    /** Someone else showed an effect; `from` is who. */
    onFx(listener: (name: string, from: string) => void): Unsubscribe {
      // Someone else's device may not keep to the limit, so it is kept here too.
      const heard = new Map<string, number[]>();
      return bus.on("FX", ({ name }, sender) => {
        if (sender.identity === userId) return;
        const now = Date.now();
        const recent = (heard.get(sender.identity) ?? []).filter((at) => now - at < 1000);
        if (recent.length >= FX_PER_SECOND) return;
        heard.set(sender.identity, [...recent, now]);
        listener(name, sender.identity);
      });
    },
    /** Host: everyone takes a photo after `delayMs`. Rejects when the server refuses. */
    startShot: (payload: StartShot) => bus.send({ type: "START_SHOT", payload }),
    /** A command that came just before is told too: a slow phone may still be opening the booth. */
    onStartShot(listener: (payload: StartShot) => void): Unsubscribe {
      shotListeners.add(listener);
      if (lastShot) {
        const left = lastShot.payload.delayMs - (Date.now() - lastShot.at);
        if (left > -LATE_SHOT_MS) listener({ ...lastShot.payload, delayMs: Math.max(0, left) });
      }
      return () => shotListeners.delete(listener);
    },
    announceShot: (round: number) =>
      void bus.send({ type: "SHOT_UPLOADED", payload: { round } }).catch(() => {}),
    /** A shot arrived or the room changed: whoever shows either should read again. */
    onNews(listener: () => void): Unsubscribe {
      const unsubscribers = [
        bus.on("SHOT_UPLOADED", () => listener()),
        bus.on("ROOM_CHANGED", () => listener()),
      ];
      return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
    },
    /** Call after changing the room on the server: everyone, this device included, reads it again. */
    async roomChanged() {
      if (isConnected()) await bus.send({ type: "ROOM_CHANGED" }).catch(() => {});
      await reload();
    },
    video: (identity: string) => elements.get(identity),
    /** Picture and mask a worker machine made of this person; undefined when none is working. */
    processedVideo: (identity: string) => elements.getProcessed?.(identity),
  };
}
