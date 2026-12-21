import { beforeEach, expect, test, vi } from "vitest";
import { createDevices, type DevicesState } from "./devices";

const report = vi.hoisted(() => vi.fn());
vi.mock("@/core/adapters", () => ({ reportPerformance: report }));

function fakeStream(label: string) {
  const track = Object.assign(new EventTarget(), { stop: vi.fn(), label });
  return { label, track, getTracks: () => [track] } as unknown as MediaStream & {
    label: string;
    track: { stop: ReturnType<typeof vi.fn> };
  };
}

/** A phone: the back camera opens only when asked for it exactly, if `hasBack`. */
function setup(hasBack: boolean) {
  const asked: unknown[] = [];
  const getStream = vi.fn(async (constraints?: MediaStreamConstraints) => {
    const facing = (constraints?.video as { facingMode?: unknown } | undefined)?.facingMode;
    asked.push(facing);
    const wantsBack = typeof facing === "object" || facing === "environment";
    if (wantsBack && !hasBack) throw new Error("OverconstrainedError");
    return fakeStream(wantsBack ? "back" : "front");
  });
  const onStream = vi.fn();
  const devices = createDevices({ mediaSource: { getStream }, onState: vi.fn(), onStream });
  return { devices, onStream, asked };
}

beforeEach(() => {
  report.mockReset();
  vi.stubGlobal("sessionStorage", {
    getItem: () => null,
    setItem: vi.fn(),
  });
  vi.stubGlobal("navigator", {
    mediaDevices: {
      enumerateDevices: async () => [{ kind: "videoinput" }, { kind: "videoinput" }],
    },
  });
});

test("measures camera success and failure without recording microphone events", async () => {
  const { devices } = setup(true);
  await devices.start("camera");
  expect(report).toHaveBeenCalledWith("camera_open_result", 1);
  expect(report).toHaveBeenCalledWith("camera_open_ms", expect.any(Number));
  report.mockReset();
  const blocked = createDevices({
    mediaSource: { getStream: vi.fn().mockRejectedValue(new Error("denied")) },
    onState: vi.fn(),
    onStream: vi.fn(),
  });
  await blocked.start("camera");
  await blocked.start("mic");
  expect(report.mock.calls).toEqual([["camera_open_result", 0]]);
});

test("switching opens the other camera and reports it", async () => {
  const { devices, onStream } = setup(true);
  await devices.start("camera");
  const front = devices.stream("camera") as unknown as { track: { stop: () => void } };
  expect(await devices.switchCamera()).toBe(true);
  expect(devices.facing()).toBe("environment");
  expect((devices.stream("camera") as unknown as { label: string }).label).toBe("back");
  expect(front.track.stop).toHaveBeenCalled();
  expect(onStream).toHaveBeenLastCalledWith("camera", devices.stream("camera"));
});

test("when the other camera will not open the old one comes back, and it says so", async () => {
  const { devices } = setup(false);
  await devices.start("camera");
  expect(await devices.switchCamera()).toBe(false);
  expect(devices.facing()).toBe("user");
  expect((devices.stream("camera") as unknown as { label: string }).label).toBe("front");
});

test("nothing to switch while the camera is off", async () => {
  const { devices } = setup(true);
  expect(await devices.switchCamera()).toBe(false);
});

test("does not reopen old camera when stopped during a failing switch (G29)", async () => {
  let rejectNext!: (err: Error) => void;
  const getStream = vi
    .fn()
    .mockResolvedValueOnce(fakeStream("front"))
    .mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          rejectNext = reject;
        }),
    )
    .mockResolvedValueOnce(fakeStream("front-reopened"));
  const devices = createDevices({
    mediaSource: { getStream },
    onState: vi.fn(),
    onStream: vi.fn(),
  });
  await devices.start("camera");

  const switching = devices.switchCamera();
  devices.stopAll();
  rejectNext(new Error("OverconstrainedError"));

  expect(await switching).toBe(false);
  // Only 2 calls: initial start + attempted switch; never a 3rd call to reopen the old camera.
  expect(getStream).toHaveBeenCalledTimes(2);
});

test("turning the camera off during a switch still tells the call (G9)", async () => {
  const { devices, onStream } = setup(true);
  await devices.start("camera");
  const switching = devices.switchCamera();
  devices.stop("camera");
  expect(await switching).toBe(false);
  expect(devices.stream("camera")).toBeUndefined();
  expect(onStream).toHaveBeenLastCalledWith("camera", null);
});

test("a device that fails says which one it is, and opening it again clears only that", async () => {
  const states: DevicesState[] = [];
  let micBlocked = true;
  const getStream = vi.fn(async (constraints?: MediaStreamConstraints) => {
    const blocked = constraints?.audio ? micBlocked : true;
    if (blocked) throw Object.assign(new Error("no"), { name: "NotAllowedError" });
    return fakeStream("mic");
  });
  const devices = createDevices({
    mediaSource: { getStream },
    onState: (state) => states.push(state),
    onStream: vi.fn(),
  });
  await devices.start("camera");
  await devices.start("mic");
  expect(states.at(-1)?.errors).toEqual({ camera: "denied", mic: "denied" });
  micBlocked = false;
  await devices.start("mic");
  expect(states.at(-1)?.errors).toEqual({ camera: "denied", mic: undefined });
  expect(states.at(-1)?.status).toEqual({ camera: "off", mic: "on" });
});
