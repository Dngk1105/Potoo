import type { Device } from "./devices";

const KEY = "potoo:devices";
const NONE: Record<Device, boolean> = { camera: false, mic: false };

/** What was on in prejoin or last in the lobby, so that both that step and F5 keep it. */
export function readDeviceChoice(): Record<Device, boolean> {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    const { camera, mic } = (saved ?? NONE) as Record<string, unknown>;
    return { camera: camera === true, mic: mic === true };
  } catch {
    return NONE;
  }
}

export function saveDeviceChoice(change: Partial<Record<Device, boolean>>) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...readDeviceChoice(), ...change }));
  } catch {
    // Storage can be blocked; people then turn the camera on again by hand.
  }
}

export type Facing = "user" | "environment";
const FACING_KEY = "potoo:facing";

/** Which camera of a phone the person chose; carries from prejoin into the call and F5. */
export function readFacing(): Facing {
  try {
    return sessionStorage.getItem(FACING_KEY) === "environment" ? "environment" : "user";
  } catch {
    return "user";
  }
}

export function saveFacing(facing: Facing) {
  try {
    sessionStorage.setItem(FACING_KEY, facing);
  } catch {
    // Without storage the front camera comes back after F5.
  }
}
