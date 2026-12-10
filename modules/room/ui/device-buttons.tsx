"use client";

import { Camera, CameraOff, Mic, MicOff, SwitchCamera } from "lucide-react";
import { Button } from "@/core/ui";
import type { Device, DeviceStatus } from "../state/devices";

export type DeviceButtonsProps = {
  status: Readonly<Record<Device, DeviceStatus>>;
  onToggle: (device: Device) => void;
  /** Front or back camera. Given only where changing is allowed. */
  flip?: { cameras: number; onFlip: () => void };
};

export function DeviceButtons({ status, onToggle, flip }: DeviceButtonsProps) {
  const cameraOn = status.camera === "on";
  const micOn = status.mic === "on";
  return (
    <>
      <Button
        type="button"
        variant="outline"
        aria-pressed={cameraOn}
        disabled={status.camera === "starting"}
        data-slot="camera-toggle"
        onClick={() => onToggle("camera")}
      >
        {cameraOn ? <Camera aria-hidden="true" /> : <CameraOff aria-hidden="true" />}
        {cameraOn ? "Tắt cam" : "Bật cam"}
      </Button>
      {flip && flip.cameras > 1 && cameraOn ? (
        <Button type="button" variant="outline" data-slot="camera-flip" onClick={flip.onFlip}>
          <SwitchCamera aria-hidden="true" />
          Đổi cam
        </Button>
      ) : null}
      <Button
        type="button"
        variant="outline"
        aria-pressed={micOn}
        disabled={status.mic === "starting"}
        data-slot="mic-toggle"
        onClick={() => onToggle("mic")}
      >
        {micOn ? <Mic aria-hidden="true" /> : <MicOff aria-hidden="true" />}
        {micOn ? "Tắt mic" : "Bật mic"}
      </Button>
    </>
  );
}
