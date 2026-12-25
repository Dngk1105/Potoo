import type { MediaSource } from "@/core/contracts";
import type { CameraPermissionErrorReason } from "@/core/ui";
import { reportPerformance } from "@/core/adapters";
import { resolveCameraErrorReason } from "../logic/camera-error";
import { readFacing, saveFacing, type Facing } from "./device-choice";

export type Device = "camera" | "mic";
export type DeviceStatus = "off" | "starting" | "on";
/** Devices that did not open, and why. */
export type DeviceErrors = Readonly<Partial<Record<Device, CameraPermissionErrorReason>>>;
export type DevicesState = {
  status: Readonly<Record<Device, DeviceStatus>>;
  errors: DeviceErrors;
  /** Which way the camera looks; "environment" is the back camera of a phone. */
  facing: Facing;
  /** Cameras the browser sees, counted once the camera is on. */
  cameras: number;
};

/** The same stream feeds the call and the shots, so it is asked for at shot size. */
const FRAME_RATE = { ideal: 30, max: 30 };
const WIDE = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: FRAME_RATE };
/**
 * Held upright, 16:9 is so narrow that it cuts off the shoulders. The others get at most 20 pictures a
 * second (LiveKit's middle layer), so 30 would only heat the phone.
 */
const PHONE = {
  width: { ideal: 1280 },
  height: { ideal: 960 },
  frameRate: { ideal: 24, max: 30 },
};
const isPhone = () =>
  typeof matchMedia === "function" && matchMedia("(hover: none) and (pointer: coarse)").matches;
const MIC: MediaStreamConstraints = {
  audio: { echoCancellation: true, noiseSuppression: true },
  video: false,
};

/** `exact` when switching, so that a phone without the other camera fails instead of reusing this one. */
const cameraConstraints = (facing: Facing, exact = false): MediaStreamConstraints => ({
  audio: false,
  video: { ...(isPhone() ? PHONE : WIDE), facingMode: exact ? { exact: facing } : facing },
});

async function countCameras(): Promise<number> {
  try {
    const all = (await navigator.mediaDevices.enumerateDevices()) as MediaDeviceInfo[];
    return all.filter(({ kind }) => kind === "videoinput").length;
  } catch {
    return 0;
  }
}

export const DEVICES_OFF: DevicesState = {
  status: { camera: "off", mic: "off" },
  errors: {},
  facing: "user",
  cameras: 0,
};

export type Devices = ReturnType<typeof createDevices>;

/** Camera and mic, opened and closed separately so that one failing does not take the other along. */
export function createDevices({
  mediaSource,
  onState,
  onStream,
}: {
  mediaSource: MediaSource;
  onState: (state: DevicesState) => void;
  /** A device came on (stream) or went off (null). */
  onStream: (device: Device, stream: MediaStream | null) => void;
}) {
  let state: DevicesState = { ...DEVICES_OFF, facing: readFacing() };
  const streams: Partial<Record<Device, MediaStream>> = {};
  /** Grows on every start and stop: a stream that opens for an older one is closed at once. */
  const attempts: Record<Device, number> = { camera: 0, mic: 0 };

  /** The old camera is let go, the new one not open yet. */
  let switching = false;

  function set(device: Device, status: DeviceStatus, errors = state.errors) {
    state = { ...state, status: { ...state.status, [device]: status }, errors };
    onState(state);
  }
  function watch(device: Device, stream: MediaStream) {
    // Unplugged, or taken back by the browser.
    stream.getTracks()[0]?.addEventListener("ended", () => {
      if (streams[device] === stream) stop(device);
    });
  }
  function stop(device: Device) {
    attempts[device]++;
    const stream = streams[device];
    delete streams[device];
    if (state.status[device] !== "off") set(device, "off");
    // Told before the tracks stop, while they can still be taken off the call.
    if (stream || (device === "camera" && switching)) onStream(device, null);
    if (device === "camera") switching = false;
    for (const track of stream?.getTracks() ?? []) track.stop();
  }

  function setCameras(cameras: number) {
    state = { ...state, cameras };
    onState(state);
  }
  async function open(facing: Facing, exact = false) {
    try {
      return { facing, stream: await mediaSource.getStream(cameraConstraints(facing, exact)) };
    } catch {
      return null;
    }
  }

  return {
    stream: (device: Device) => streams[device],
    facing: () => state.facing,
    stop,
    stopAll() {
      stop("camera");
      stop("mic");
    },
    async start(device: Device) {
      if (state.status[device] !== "off") return;
      const attempt = ++attempts[device];
      const started = performance.now();
      let opened = false;
      set(device, "starting", { ...state.errors, [device]: undefined });
      try {
        const constraints = device === "camera" ? cameraConstraints(state.facing) : MIC;
        const stream = await mediaSource.getStream(constraints);
        if (attempts[device] !== attempt) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }
        opened = true;
        if (device === "camera") {
          reportPerformance("camera_open_result", 1);
          reportPerformance("camera_open_ms", performance.now() - started);
        }
        streams[device] = stream;
        watch(device, stream);
        set(device, "on");
        onStream(device, stream);
        if (device === "camera") void countCameras().then(setCameras);
      } catch (error) {
        if (attempts[device] !== attempt) return;
        if (device === "camera" && !opened) reportPerformance("camera_open_result", 0);
        set(device, "off", { ...state.errors, [device]: resolveCameraErrorReason(error) });
      }
    },
    /**
     * Front camera to back one and back. A phone rarely opens two cameras at once, so the old one
     * is let go first and reopened when the other will not open. False when nothing changed.
     */
    async switchCamera(): Promise<boolean> {
      const before = streams.camera;
      if (state.status.camera !== "on" || !before) return false;
      const next: Facing = state.facing === "user" ? "environment" : "user";
      const attempt = ++attempts.camera;
      delete streams.camera;
      switching = true;
      set("camera", "starting");
      for (const track of before.getTracks()) track.stop();
      const switched = await open(next, true);
      if (attempts.camera !== attempt) {
        for (const track of switched?.stream.getTracks() ?? []) track.stop();
        return false;
      }
      const opened = switched ?? (await open(state.facing));
      if (attempts.camera !== attempt) {
        for (const track of opened?.stream.getTracks() ?? []) track.stop();
        return false;
      }
      switching = false;
      if (!opened) {
        onStream("camera", null);
        set("camera", "off");
        return false;
      }
      streams.camera = opened.stream;
      watch("camera", opened.stream);
      state = { ...state, facing: opened.facing };
      saveFacing(opened.facing);
      set("camera", "on");
      onStream("camera", opened.stream);
      return opened.facing === next;
    },
    dismissError() {
      state = { ...state, errors: {} };
      onState(state);
    },
  };
}
