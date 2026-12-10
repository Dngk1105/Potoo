"use client";

import {
  Button,
  CameraPermissionGuide,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  type CameraPermissionErrorReason,
} from "@/core/ui";
import type { Device } from "./state/devices";

const NAMES: Record<Device, string> = { camera: "cam", mic: "mic" };

function titleOf(device: Device, reason: CameraPermissionErrorReason): string {
  const name = NAMES[device];
  const titles: Record<CameraPermissionErrorReason, string> = {
    denied: `Trình duyệt đang chặn ${name}`,
    "not-found": `Không tìm thấy ${name}`,
    "in-use": `Ứng dụng khác đang dùng ${name}`,
    unknown: `Chưa mở được ${name}`,
  };
  return titles[reason];
}

export interface CameraPermissionDialogProps {
  device: Device;
  errorReason: CameraPermissionErrorReason | null;
  isRetrying?: boolean;
  onRetry: () => void;
  onClose: () => void;
}

/** How to get a camera or mic that did not open. */
export function CameraPermissionDialog({
  device,
  errorReason,
  isRetrying = false,
  onRetry,
  onClose,
}: CameraPermissionDialogProps) {
  return (
    <Dialog
      open={errorReason !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        data-slot="camera-permission-dialog"
        className="max-h-dvh overflow-y-auto pb-0 sm:max-w-lg"
      >
        <DialogHeader>
          <DialogTitle>{errorReason ? titleOf(device, errorReason) : ""}</DialogTitle>
          <DialogDescription>
            {device === "camera"
              ? "Không có cam thì chưa chụp được."
              : "Không có mic thì mọi người không nghe thấy bạn. Vẫn chụp được."}
          </DialogDescription>
        </DialogHeader>
        {errorReason ? (
          <CameraPermissionGuide
            errorReason={errorReason}
            onRetry={onRetry}
            isRetrying={isRetrying}
            secondaryAction={
              <Button
                type="button"
                size="lg"
                variant="outline"
                data-slot="camera-permission-close"
                onClick={onClose}
              >
                Đóng
              </Button>
            }
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
