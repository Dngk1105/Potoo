"use client";

import { useTranslations } from "next-intl";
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
import type { Device } from "../state/devices";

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
  const t = useTranslations("room.cameraPermissionDialog");
  const name = device === "camera" ? t("camName") : t("micName");
  const titles: Record<CameraPermissionErrorReason, string> = {
    denied: t("titleDenied", { name }),
    "not-found": t("titleNotFound", { name }),
    "in-use": t("titleInUse", { name }),
    unknown: t("titleUnknown", { name }),
  };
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
          <DialogTitle>{errorReason ? titles[errorReason] : ""}</DialogTitle>
          <DialogDescription>
            {device === "camera" ? t("descriptionCamera") : t("descriptionMic")}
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
                {t("close")}
              </Button>
            }
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
