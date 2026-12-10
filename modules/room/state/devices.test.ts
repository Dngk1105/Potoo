import { beforeEach, expect, test, vi } from "vitest";
import { createDevices } from "./devices";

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
