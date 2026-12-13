"use client";

import * as React from "react";
import { CameraOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/core/ui";
import type { useDevicePreview } from "../state/use-device-preview";
import { DeviceButtons } from "./device-buttons";
import { DeviceErrorsDialog } from "./device-error-dialog";

function CameraPreview({ stream, mirrored }: { stream: MediaStream; mirrored: boolean }) {
  const video = React.useRef<HTMLVideoElement>(null);
  React.useLayoutEffect(() => {
    if (video.current) video.current.srcObject = stream;
  }, [stream]);
  return (
    <video
      ref={video}
      autoPlay
      muted
      playsInline
      data-slot="preview-video"
      className={cn("size-full object-cover", mirrored && "-scale-x-100")}
    />
  );
}

/** Moves while the person speaks, so they can see that the mic works. */
function MicLevel({ stream }: { stream: MediaStream }) {
  const t = useTranslations("room.devicePreview");
  const meter = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const context = new AudioContext();
    const analyser = context.createAnalyser();
    context.createMediaStreamSource(stream).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    let frame = requestAnimationFrame(function draw() {
      analyser.getFloatTimeDomainData(samples);
      const loudest = samples.reduce((max, sample) => Math.max(max, Math.abs(sample)), 0);
      if (meter.current) meter.current.style.scale = `${Math.min(loudest * 2, 1)} 1`;
      frame = requestAnimationFrame(draw);
    });
    return () => {
      cancelAnimationFrame(frame);
      void context.close();
    };
  }, [stream]);
  return (
    <div
      role="img"
      aria-label={t("micLevel")}
      className="h-2.5 w-full overflow-hidden rounded-full bg-secondary"
    >
      <div ref={meter} className="size-full origin-left scale-x-0 rounded-full bg-ready" />
    </div>
  );
}

/** Camera picture, mic level and their switches. */
export function DevicePreview({ preview }: { preview: ReturnType<typeof useDevicePreview> }) {
  const { status, streams, errors } = preview;
  const t = useTranslations("room.devicePreview");
  return (
    <div className="flex flex-col gap-3">
      <div
        className={cn(
          "flex aspect-video items-center justify-center overflow-hidden rounded-[14px]",
          streams.camera
            ? "border-2 border-border-control bg-muted"
            : "border-2 border-dashed border-border-control bg-secondary",
        )}
      >
        {streams.camera ? (
          <CameraPreview stream={streams.camera} mirrored={preview.facing === "user"} />
        ) : (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <CameraOff className="size-5" aria-hidden="true" />
            {status.camera === "starting" ? t("cameraStarting") : t("cameraOff")}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <DeviceButtons
          status={status}
          onToggle={preview.toggle}
          flip={{ cameras: preview.cameras, onFlip: () => void preview.flip() }}
        />
        <div className="min-w-24 flex-1">
          {streams.mic ? <MicLevel stream={streams.mic} /> : null}
        </div>
      </div>
      <DeviceErrorsDialog
        errors={errors}
        status={status}
        onRetry={preview.retry}
        onClose={preview.dismissError}
      />
    </div>
  );
}
