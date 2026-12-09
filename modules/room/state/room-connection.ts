import type {
  MediaSource,
  RoomBus,
  RoomParticipant,
  RoomPlace,
  RoomPort,
  RoomPresence,
  Unsubscribe,
} from "@/core/contracts";
import type { CameraPermissionErrorReason } from "@/core/ui";
import type { RoomInfo } from "../data/room-info";
import { moveTo, UNKNOWN_PRESENCE, withReady } from "../logic/presence";
import { resolveCameraErrorReason } from "../types";
import type { MediaElements } from "./media-elements";

/** `lost`: LiveKit gave up, or another device took over. `gone`: no longer a member of the room. */
export type CallStatus = "connecting" | "connected" | "lost" | "gone";
export type DeviceStatus = "off" | "starting" | "on";
type Device = "camera" | "mic";

export type RoomSnapshot = {
  status: CallStatus;
  info: RoomInfo;
  /** People connected right now, oneself included. */
  online: ReadonlySet<string>;
  presence: Readonly<Record<string, RoomPresence>>;
  /** People with a live camera, oneself included. */
  withVideo: ReadonlySet<string>;
  devices: Readonly<Record<Device, DeviceStatus>>;
  deviceError: CameraPermissionErrorReason | null;
};

/** The same stream feeds the call and the shots, so it is asked for at shot size. */
const CONSTRAINTS: Record<Device, MediaStreamConstraints> = {
  camera: {
    audio: false,
    video: {
      facingMode: "user",
      width: { ideal: 1280 },
      height: { ideal: 720 },
      frameRate: { ideal: 30, max: 30 },
    },
  },
  mic: { audio: { echoCancellation: true, noiseSuppression: true }, video: false },
};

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
    devices: { camera: "off", mic: "off" },
    deviceError: null,
  };
  const listeners = new Set<() => void>();
  const streams: Partial<Record<Device, MediaStream>> = {};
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
    if (next.place === own().place && next.readyVersion === own().readyVersion) return;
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
        set({ info });
        return;
      }
      set({ status: "gone" });
      stopDevices();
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
      // Our own devices stay on: the person may press "rejoin".
      set({ status: "lost", online, presence: onlyOnline(snapshot.presence, online) });
      return;
    }
    const arrived = [...online].some((id) => !snapshot.online.has(id));
    const left = [...snapshot.online].some((id) => !online.has(id));
    if (arrived || left) set({ online, presence: onlyOnline(snapshot.presence, online) });
    if (arrived) sendPresence();
    // Names of newcomers, and a possible new host.
    void reload();
  }
  function onTracks() {
    const videos = room.remoteTracks();
    elements.sync(videos, room.remoteAudioTracks());
    const withVideo = new Set(videos.map((track) => track.participantIdentity));
    if (streams.camera) withVideo.add(userId);
    const same =
      withVideo.size === snapshot.withVideo.size &&
      [...withVideo].every((id) => snapshot.withVideo.has(id));
    if (!same) set({ withVideo });
  }

  // Devices ------------------------------------------------------------------------------------
  const deviceStatus = (device: Device): DeviceStatus => snapshot.devices[device];
  function setDevice(device: Device, status: DeviceStatus) {
    set({ devices: { ...snapshot.devices, [device]: status } });
  }
  function publish(device: Device) {
    const track = streams[device]?.getTracks()[0];
    if (track && isConnected()) void room.publishTrack(track).catch(() => {});
  }
  function stopDevice(device: Device) {
    const stream = streams[device];
    delete streams[device];
    if (device === "camera") elements.setLocal(userId, null);
    // Stopping a published track also takes it off LiveKit (core/adapters/real/realtime.ts).
    for (const track of stream?.getTracks() ?? []) track.stop();
    if (snapshot.devices[device] !== "off") setDevice(device, "off");
    if (device === "camera") onTracks();
  }
  function stopDevices() {
    stopDevice("camera");
    stopDevice("mic");
  }
  async function startDevice(device: Device) {
    if (deviceStatus(device) !== "off") return;
    const currentRun = run;
    set({ devices: { ...snapshot.devices, [device]: "starting" }, deviceError: null });
    try {
      const stream = await mediaSource.getStream(CONSTRAINTS[device]);
      if (run !== currentRun || deviceStatus(device) !== "starting") {
        for (const track of stream.getTracks()) track.stop();
        return;
      }
      streams[device] = stream;
      // Unplugged, or taken back by the browser.
      stream.getTracks()[0]?.addEventListener("ended", () => {
        if (streams[device] === stream) stopDevice(device);
      });
      if (device === "camera") elements.setLocal(userId, stream);
      setDevice(device, "on");
      if (device === "camera") onTracks();
      publish(device);
    } catch (error) {
      if (run !== currentRun) return;
      set({
        devices: { ...snapshot.devices, [device]: "off" },
        deviceError: resolveCameraErrorReason(error),
      });
    }
  }

  // Connection ---------------------------------------------------------------------------------
  async function connect() {
    const currentRun = run;
    set({ status: "connecting" });
    try {
      await room.join({ roomId: initialInfo.id });
      if (run !== currentRun) return;
      set({ status: "connected" });
      onParticipants();
      onTracks();
      publish("camera");
      publish("mic");
      sendPresence(true);
    } catch {
      if (run !== currentRun) return;
      set({ status: "lost" });
      // Blocked, kicked or room closed look the same as no network here; the database knows.
      await reload();
    }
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
        bus.on("PRESENCE", ({ ask, ...presence }, sender) => {
          set({ presence: { ...snapshot.presence, [sender.identity]: presence } });
          if (ask) sendPresence();
        }),
      ];
      void connect();
      return () => {
        run++;
        for (const unsubscribe of unsubscribers) unsubscribe();
        stopDevices();
        elements.clear();
        void room.leave().catch(() => {});
        set({
          status: "connecting",
          online: new Set(),
          withVideo: new Set(),
          presence: { [userId]: { ...own(), readyVersion: null } },
        });
      };
    },
    /** After `lost`. */
    rejoin: () => void connect(),
    goTo: (place: RoomPlace) => setOwnPresence(moveTo(own(), place)),
    setReady: (ready: boolean) =>
      setOwnPresence(withReady(own(), ready, snapshot.info.boothVersion)),
    startDevice,
    stopDevice,
    dismissDeviceError: () => set({ deviceError: null }),
    /** For shots: the camera at full size, or undefined when it is off. */
    cameraTrack: () => streams.camera?.getVideoTracks()[0],
    /** Call after changing the room on the server: everyone, this device included, reads it again. */
    async roomChanged() {
      if (isConnected()) await bus.send({ type: "ROOM_CHANGED" }).catch(() => {});
      await reload();
    },
    video: (identity: string) => elements.get(identity),
  };
}
