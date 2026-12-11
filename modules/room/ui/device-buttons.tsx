"use client";

import { Camera, CameraOff, Mic, MicOff, SwitchCamera } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/core/ui";
import type { Device, DeviceStatus } from "../state/devices";

export type DeviceButtonsProps = {
  status: Readonly<Record<Device, DeviceStatus>>;
  onToggle: (device: Device) => void;
  /** Front or back camera. Given only where changing is allowed. */
  flip?: { cameras: number; onFlip: () => void };
};

/** Only the icon on a phone. */
function Label({ children }: { children: string }) {
  return <span className="sr-only sm:not-sr-only">{children}</span>;
}

export function DeviceButtons({ status, onToggle, flip }: DeviceButtonsProps) {
  const cameraOn = status.camera === "on";
  const micOn = status.mic === "on";
  const t = useTranslations("room.deviceButtons");
  return (
    <>
      <Button
        type="button"
        variant={cameraOn ? "outline" : "destructive"}
        disabled={status.camera === "starting"}
        data-slot="camera-toggle"
        className="min-w-12 px-3 sm:px-5"
        onClick={() => onToggle("camera")}
      >
        {cameraOn ? <Camera aria-hidden="true" /> : <CameraOff aria-hidden="true" />}
        <Label>{cameraOn ? t("turnCameraOff") : t("turnCameraOn")}</Label>
      </Button>
      {flip && flip.cameras > 1 && cameraOn ? (
        <Button
          type="button"
          variant="outline"
          data-slot="camera-flip"
          className="min-w-12 px-3 sm:px-5"
          onClick={flip.onFlip}
        >
          <SwitchCamera aria-hidden="true" />
          <Label>{t("flipCamera")}</Label>
        </Button>
      ) : null}
      <Button
        type="button"
        variant={micOn ? "outline" : "destructive"}
        disabled={status.mic === "starting"}
        data-slot="mic-toggle"
        className="min-w-12 px-3 sm:px-5"
        onClick={() => onToggle("mic")}
      >
        {micOn ? <Mic aria-hidden="true" /> : <MicOff aria-hidden="true" />}
        <Label>{micOn ? t("turnMicOff") : t("turnMicOn")}</Label>
      </Button>
    </>
  );
}
