"use client";

import * as React from "react";
import { Check, Crown, Download, RotateCcw, Share2 } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
  canSelectFrame?: boolean;
  canRetake?: boolean;
  onSelectFrame: (frameId: FrameLayoutKind) => void;
  onDownload: () => void;
  onShare: () => void;
  onRetake: () => void;
  isDownloading?: boolean;
}

/** Step 03: Preview finished strip on the left, quick 4-frame switcher (host-gated) and actions on the right. */
export function StripResultStep({
  mode,
  roomCode,
  activeFrame,
  shots,
  activeEffectId,
  canSelectFrame = true,
  canRetake = true,
  onSelectFrame,
  onDownload,
  onShare,
  onRetake,
  isDownloading = false,
}: StripResultStepProps) {
  const [retakeConfirmOpen, setRetakeConfirmOpen] = React.useState(false);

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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-lg">Đổi nhanh mẫu frame</CardTitle>
              {!canSelectFrame ? (
                <Badge variant="outline">
                  <Crown className="size-3.5 text-foreground" aria-hidden="true" />
                  Đồng bộ theo host
                </Badge>
              ) : null}
            </div>
            <CardDescription>
              {canSelectFrame
                ? "Thử lại 4 bố cục khung ảnh trên cùng bộ shot vừa chụp trước khi tải về."
                : "Mẫu khung ảnh đang đồng bộ theo host (chỉ xem)."}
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
                    disabled={!canSelectFrame}
                    aria-disabled={!canSelectFrame}
                    aria-pressed={selected}
                    data-slot="result-frame-option"
                    data-frame-id={preset.id}
                    data-selected={selected ? "true" : "false"}
                    onClick={() => {
                      if (!canSelectFrame) return;
                      onSelectFrame(preset.id);
                    }}
                    className={cn(
                      "flex min-h-11 cursor-pointer flex-col items-center gap-2 rounded-lg border p-3 text-center outline-none transition-colors",
                      "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                      "disabled:cursor-not-allowed disabled:opacity-75",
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

              <div className={cn("grid grid-cols-1 gap-2.5", canRetake && "sm:grid-cols-2")}>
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

                {canRetake ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    aria-haspopup="dialog"
                    data-slot="result-retake-button"
                    onClick={() => setRetakeConfirmOpen(true)}
                  >
                    <RotateCcw className="size-4" aria-hidden="true" />
                    <span>Chụp lại tất cả</span>
                  </Button>
                ) : null}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {canRetake ? (
        <Dialog open={retakeConfirmOpen} onOpenChange={setRetakeConfirmOpen}>
          <DialogContent data-slot="retake-confirm-dialog">
            <DialogHeader>
              <DialogTitle>Xác nhận chụp lại tất cả?</DialogTitle>
              <DialogDescription>
                Toàn bộ {shots.length} shot đã chụp sẽ bị xóa để bắt đầu lượt chụp mới. Thao tác này
                không thể hoàn tác.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                data-slot="retake-cancel-button"
                onClick={() => setRetakeConfirmOpen(false)}
              >
                Hủy
              </Button>
              <Button
                type="button"
                variant="destructive"
                data-slot="retake-confirm-button"
                onClick={() => {
                  setRetakeConfirmOpen(false);
                  onRetake();
                }}
              >
                Xác nhận chụp lại
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}
    </section>
  );
}
