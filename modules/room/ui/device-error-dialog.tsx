"use client";

import { CameraPermissionDialog } from "../camera-permission-dialog";
import type { Device, DeviceErrors, DeviceStatus } from "../state/devices";
import { useRoom } from "../state/room-provider";

export type DeviceErrorsDialogProps = {
  errors: DeviceErrors;
  status: Readonly<Record<Device, DeviceStatus>>;
  onRetry: (device: Device) => void;
  onClose: () => void;
};

const DEVICES: readonly Device[] = ["camera", "mic"];

/** The camera first: without it there is no photo. Trying again covers every device that failed. */
export function DeviceErrorsDialog({ errors, status, onRetry, onClose }: DeviceErrorsDialogProps) {
  const failed = DEVICES.filter((device) => errors[device]);
  const device = failed[0] ?? "camera";
  return (
    <CameraPermissionDialog
      device={device}
      errorReason={errors[device] ?? null}
      isRetrying={DEVICES.some((one) => status[one] === "starting")}
      onRetry={() => failed.forEach((one) => onRetry(one))}
      onClose={onClose}
    />
  );
}

/** The same, for the devices of the call. */
export function CallDeviceErrors() {
  const { devices, deviceErrors, connection } = useRoom();
  return (
    <DeviceErrorsDialog
      errors={deviceErrors}
      status={devices}
      onRetry={(device) => void connection.startDevice(device)}
      onClose={connection.dismissDeviceErrors}
    />
  );
}
