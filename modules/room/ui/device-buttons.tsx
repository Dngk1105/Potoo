"use client";

import { Camera, CameraOff, Mic, MicOff } from "lucide-react";
import { Button } from "@/core/ui";
import type { Device, DeviceStatus } from "../state/devices";

export type DeviceButtonsProps = {
  status: Readonly<Record<Device, DeviceStatus>>;
  onToggle: (device: Device) => void;
};

export function DeviceButtons({ status, onToggle }: DeviceButtonsProps) {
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
