"use client";

import * as React from "react";
import { Check, Download, RotateCcw, Share2 } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  cn,
} from "@/core/ui";
import { FrameLayoutThumbnail, StripPreview } from "./strip-preview";
import {
  ROOM_FRAME_PRESETS,
  type BoothEffectId,
  type CapturedShot,
  type FrameLayoutKind,
  type RoomFramePreset,
  type RoomMode,
} from "./types";

export interface StripResultStepProps {
  mode: RoomMode;
  roomCode: string;
  activeFrame: RoomFramePreset;
  shots: readonly CapturedShot[];
  activeEffectId: BoothEffectId;
  onSelectFrame: (frameId: FrameLayoutKind) => void;
  onDownload: () => void;
  onShare: () => void;
  onRetake: () => void;
  isDownloading?: boolean;
}

/** Step 03: Preview finished strip on the left, quick 4-frame switcher and actions on the right. */
export function StripResultStep({
  mode,
  roomCode,
  activeFrame,
  shots,
  activeEffectId,
  onSelectFrame,
  onDownload,
  onShare,
  onRetake,
  isDownloading = false,
}: StripResultStepProps) {
  return (
    <section
      data-slot="room-step-download"
      className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12"
    >
      <div
        data-slot="result-strip-column"
        className="flex flex-col items-center gap-3 lg:col-span-6"
      >
        <div className="flex w-full max-w-sm items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Bước 03
            </p>
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
              Xem trước &amp; tải về máy
            </h1>
          </div>
          <Badge variant="secondary">Hoàn tất</Badge>
        </div>

        <StripPreview
          preset={activeFrame}
          shots={shots}
          effectId={activeEffectId}
          roomCode={mode === "solo" ? null : roomCode}
          caption="Phô tô bút"
          size="full"
        />
      </div>

      <div data-slot="result-actions-column" className="flex flex-col gap-5 lg:col-span-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Đổi nhanh mẫu frame</CardTitle>
            <CardDescription>
              Thử lại 4 bố cục khung ảnh trên cùng bộ shot vừa chụp trước khi tải về.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            <div data-slot="result-frame-grid" className="grid grid-cols-2 gap-3">
              {ROOM_FRAME_PRESETS.map((preset) => {
                const selected = preset.id === activeFrame.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={selected}
                    data-slot="result-frame-option"
                    data-frame-id={preset.id}
                    data-selected={selected ? "true" : "false"}
                    onClick={() => onSelectFrame(preset.id)}
                    className={cn(
                      "flex min-h-11 cursor-pointer flex-col items-center gap-2 rounded-lg border p-3 text-center outline-none transition-colors",
                      "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                      selected
                        ? "border-2 border-primary bg-card text-card-foreground"
                        : "border-border bg-background text-foreground hover:border-foreground/40 hover:bg-secondary/40",
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span className="font-display text-sm font-semibold">{preset.label}</span>
                      {selected ? (
                        <span
                          aria-hidden="true"
                          className="inline-flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground"
                        >
                          <Check className="size-3" />
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {preset.manifest.slots.length} slot
                        </span>
                      )}
                    </div>
                    <FrameLayoutThumbnail preset={preset} selected={selected} compact />
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col gap-2.5 border-t border-border pt-4">
              <Button
                type="button"
                variant="default"
                size="lg"
                disabled={isDownloading}
                data-slot="result-download-button"
                onClick={onDownload}
                className="w-full"
              >
                <Download className="size-4" aria-hidden="true" />
                <span>{isDownloading ? "Đang tạo ảnh…" : "Tải về"}</span>
              </Button>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  data-slot="result-share-button"
                  onClick={onShare}
                >
                  <Share2 className="size-4" aria-hidden="true" />
                  <span>Chia sẻ</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  data-slot="result-retake-button"
                  onClick={onRetake}
                >
                  <RotateCcw className="size-4" aria-hidden="true" />
                  <span>Chụp lại</span>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
