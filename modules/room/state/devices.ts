import type { MediaSource } from "@/core/contracts";
import type { CameraPermissionErrorReason } from "@/core/ui";
import { resolveCameraErrorReason } from "../logic/camera-error";

export type Device = "camera" | "mic";
export type DeviceStatus = "off" | "starting" | "on";
export type DevicesState = {
  status: Readonly<Record<Device, DeviceStatus>>;
  error: CameraPermissionErrorReason | null;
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

export const DEVICES_OFF: DevicesState = { status: { camera: "off", mic: "off" }, error: null };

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
  let state = DEVICES_OFF;
  const streams: Partial<Record<Device, MediaStream>> = {};
  /** Grows on every start and stop: a stream that opens for an older one is closed at once. */
  const attempts: Record<Device, number> = { camera: 0, mic: 0 };

  function set(device: Device, status: DeviceStatus, error = state.error) {
    state = { status: { ...state.status, [device]: status }, error };
    onState(state);
  }
  function stop(device: Device) {
    attempts[device]++;
    const stream = streams[device];
    delete streams[device];
    if (state.status[device] !== "off") set(device, "off");
    // Told before the tracks stop, while they can still be taken off the call.
    if (stream) onStream(device, null);
    for (const track of stream?.getTracks() ?? []) track.stop();
  }

  return {
    stream: (device: Device) => streams[device],
    stop,
    stopAll() {
      stop("camera");
      stop("mic");
    },
    async start(device: Device) {
      if (state.status[device] !== "off") return;
      const attempt = ++attempts[device];
      set(device, "starting", null);
      try {
        const stream = await mediaSource.getStream(CONSTRAINTS[device]);
        if (attempts[device] !== attempt) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }
        streams[device] = stream;
        // Unplugged, or taken back by the browser.
        stream.getTracks()[0]?.addEventListener("ended", () => {
          if (streams[device] === stream) stop(device);
        });
        set(device, "on");
        onStream(device, stream);
      } catch (error) {
        if (attempts[device] === attempt) set(device, "off", resolveCameraErrorReason(error));
      }
    },
    dismissError() {
      state = { ...state, error: null };
      onState(state);
    },
  };
}
