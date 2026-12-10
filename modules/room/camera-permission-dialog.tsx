"use client";

import * as React from "react";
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

export interface CameraPermissionDialogBodyProps {
  errorReason: CameraPermissionErrorReason;
  isRetrying?: boolean;
  onRetry: () => void;
  onClose: () => void;
}

/** Popup body wrapping CameraPermissionGuide with Retry and Close actions. */
export function CameraPermissionDialogBody({
  errorReason,
  isRetrying = false,
  onRetry,
  onClose,
}: CameraPermissionDialogBodyProps) {
  return (
    <CameraPermissionGuide
      errorReason={errorReason}
      onRetry={onRetry}
      isRetrying={isRetrying}
      retryLabel="Thử lại"
      secondaryAction={
        <Button
          type="button"
          variant="outline"
          data-slot="camera-permission-close"
          onClick={onClose}
        >
          Đóng
        </Button>
      }
    />
  );
}

export interface CameraPermissionDialogProps {
  errorReason: CameraPermissionErrorReason | null;
  isRetrying?: boolean;
  onRetry: () => void;
  onClose: () => void;
}

/** Modal Dialog popup showing browser camera/microphone troubleshooting without displacing booth layout. */
export function CameraPermissionDialog({
  errorReason,
  isRetrying = false,
  onRetry,
  onClose,
}: CameraPermissionDialogProps) {
  return (
    <Dialog
      open={Boolean(errorReason)}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogContent
        data-slot="camera-permission-dialog"
        className="max-h-screen overflow-y-auto p-3 sm:max-w-2xl sm:p-5"
      >
        <DialogHeader className="sr-only">
          <DialogTitle>Lỗi quyền camera và micro</DialogTitle>
          <DialogDescription>
            Hướng dẫn cấp quyền camera và micro cho trình duyệt rồi bấm thử lại hoặc đóng hộp thoại.
          </DialogDescription>
        </DialogHeader>

        {errorReason ? (
          <CameraPermissionDialogBody
            errorReason={errorReason}
            isRetrying={isRetrying}
            onRetry={onRetry}
            onClose={onClose}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
