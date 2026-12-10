"use client";

import * as React from "react";
import { toast } from "@/core/ui";
import { readDeviceChoice, saveDeviceChoice } from "./device-choice";
import { createDevices, DEVICES_OFF, type Device } from "./devices";
import { createMediaSource } from "./room-provider";

/** Camera and mic before entering the room. Opens both at once; the choice carries into the call. */
export function useDevicePreview(media: "real" | "mock") {
  const [state, setState] = React.useState(DEVICES_OFF);
  const [streams, setStreams] = React.useState<Record<Device, MediaStream | null>>({
    camera: null,
    mic: null,
  });
  const [devices] = React.useState(() =>
    createDevices({
      mediaSource: createMediaSource(media),
      onState: setState,
      onStream: (device, stream) => setStreams((all) => ({ ...all, [device]: stream })),
    }),
  );

  React.useEffect(() => {
    void devices.start("camera");
    void devices.start("mic");
    return devices.stopAll;
  }, [devices]);

  return {
    ...state,
    streams,
    retry: () => void devices.start("camera"),
    async flip(): Promise<boolean> {
      const changed = await devices.switchCamera();
      if (!changed) {
        toast({
          title: "Không đổi được cam",
          description: "Máy không mở được cam kia, nên vẫn dùng cam cũ.",
          variant: "destructive",
        });
      }
      return changed;
    },
    dismissError: devices.dismissError,
    toggle(device: Device) {
      if (state.status[device] === "off") void devices.start(device);
      else devices.stop(device);
    },
    /** Remember what is on and let go of it, so that the call can open it. */
    handOver() {
      saveDeviceChoice({
        camera: state.status.camera === "on",
        mic: state.status.mic === "on",
      });
      devices.stopAll();
    },
    /** The call did not come about: open what was on again. */
    takeBack() {
      const { camera, mic } = readDeviceChoice();
      if (camera) void devices.start("camera");
      if (mic) void devices.start("mic");
    },
  };
}
