"use client";

import * as React from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Images,
  Loader2,
  LogOut,
  Save,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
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
} from "@/core/ui";
import { StripPreview } from "./strip-preview";
import {
  canStartNextSession,
  getRemainingSessions,
  type BoothEffectId,
  type CapturedShot,
  type RoomFramePreset,
  type RoomMode,
} from "./types";

export type SessionStripDecision = "pending" | "saved" | "discarded";

export interface StripResultStepProps {
  mode?: RoomMode;
  roomCode: string;
  activeFrame: RoomFramePreset;
  shots: readonly CapturedShot[];
  slotAssignments?: readonly (string | null)[];
  activeEffectId: BoothEffectId;
  canStartAnotherSession?: boolean;
  roomEndedByHost?: boolean;
  completedSessions?: number;
  maxSessions?: number | null;
  stripDecision?: SessionStripDecision;
  savedDraftId?: string | null;
  isFinishing?: boolean;
  onSaveDraft: () => void;
  onDiscardStrip: () => void;
  onStartNextSession: () => void;
  onFinishToGallery: () => void;
  onFinishToStudio: () => void;
  onSaveAndFinish?: (destination: "gallery" | "studio") => void;
}

/**
 * Step 04 (Session Result):
 * Each finished session produces 1 strip. Every user decides independently to
 * "Lưu để chỉnh sau" (save draft to Gallery) or "Xóa luôn" (discard), then either
 * capture the next session (within room maxSessions) or click "Kết thúc" to unlock
 * AppShell and edit privately in Gallery/Studio.
 */
export function StripResultStep({
  roomCode,
  activeFrame,
  shots,
  slotAssignments,
  activeEffectId,
  canStartAnotherSession = true,
  roomEndedByHost = false,
  completedSessions = 1,
  maxSessions = null,
  stripDecision = "pending",
  savedDraftId = null,
  isFinishing = false,
  onSaveDraft,
  onDiscardStrip,
  onStartNextSession,
  onFinishToGallery,
  onFinishToStudio,
  onSaveAndFinish,
}: StripResultStepProps) {
  const [discardConfirmOpen, setDiscardConfirmOpen] = React.useState(false);
  const [unsavedFinishTarget, setUnsavedFinishTarget] = React.useState<"gallery" | "studio" | null>(
    null,
  );

  const withinSessionLimit = canStartNextSession(completedSessions, maxSessions);
  const remainingSessions = getRemainingSessions(completedSessions, maxSessions);
  const canHostCaptureNext = canStartAnotherSession && withinSessionLimit && !roomEndedByHost;
  const requiresUnsavedConfirm = stripDecision === "pending";

  const requestFinish = (destination: "gallery" | "studio") => {
    if (requiresUnsavedConfirm) {
      setUnsavedFinishTarget(destination);
      return;
    }
    if (destination === "studio") {
      onFinishToStudio();
    } else {
      onFinishToGallery();
    }
  };

  return (
    <section
      data-slot="room-step-result"
      data-room-ended-by-host={roomEndedByHost ? "true" : "false"}
      data-strip-decision={stripDecision}
      data-unsaved-warning-required={requiresUnsavedConfirm ? "true" : "false"}
      className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12"
    >
      <div
        data-slot="result-strip-column"
        className="flex flex-col items-center gap-3 lg:col-span-6"
      >
        <div className="flex w-full max-w-sm items-center justify-between gap-2">
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Kết quả phiên chụp
          </h1>
          <Badge variant="secondary" data-slot="result-session-limit-badge">
            {maxSessions === null
              ? `Phiên #${completedSessions}`
              : `${completedSessions}/${maxSessions} phiên`}
          </Badge>
        </div>

        {stripDecision === "discarded" ? (
          <Card className="w-full max-w-sm border-dashed">
            <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center text-muted-foreground">
              <Trash2 className="size-8 opacity-60" aria-hidden="true" />
              <p className="font-display text-base font-semibold text-foreground">
                Đã xóa strip phiên này
              </p>
              <p className="text-xs">
                Bản chụp này không được lưu vào Thư viện ảnh. Bạn có thể chụp phiên tiếp theo hoặc
                bấm Kết thúc.
              </p>
            </CardContent>
          </Card>
        ) : (
          <StripPreview
            preset={activeFrame}
            shots={shots}
            slotAssignments={slotAssignments}
            effectId={activeEffectId}
            roomCode={roomCode}
            caption="Phô tô bút"
            size="full"
          />
        )}
      </div>

      <div data-slot="result-actions-column" className="flex flex-col gap-5 lg:col-span-6">
        {/* Per-user save or discard decision */}
        <Card data-slot="result-decision-card">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-lg">Lưu bản nháp cá nhân</CardTitle>
              {stripDecision === "saved" ? (
                <Badge variant="accent" data-slot="result-saved-badge">
                  <CheckCircle2 className="size-3.5" aria-hidden="true" />
                  Đã lưu vào Thư viện ảnh
                </Badge>
              ) : stripDecision === "discarded" ? (
                <Badge variant="outline" data-slot="result-discarded-badge">
                  Đã bỏ qua
                </Badge>
              ) : (
                <Badge variant="outline">Chưa lưu</Badge>
              )}
            </div>
            <CardDescription>
              Mỗi người tự chọn giữ hoặc xóa strip vừa chụp. Chỉnh frame, bộ lọc và sticker diễn ra
              riêng sau khi bấm <strong>Kết thúc</strong>.
            </CardDescription>
          </CardHeader>

          <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Button
              type="button"
              variant={stripDecision === "saved" ? "secondary" : "default"}
              size="lg"
              disabled={stripDecision === "saved" || stripDecision === "discarded"}
              data-slot="result-save-draft-button"
              onClick={onSaveDraft}
            >
              <Save className="size-4" aria-hidden="true" />
              <span>{stripDecision === "saved" ? "Đã lưu bản nháp" : "Lưu để chỉnh sau"}</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={stripDecision === "discarded"}
              aria-haspopup="dialog"
              data-slot="result-discard-button"
              onClick={() => setDiscardConfirmOpen(true)}
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="size-4" aria-hidden="true" />
              <span>{stripDecision === "discarded" ? "Đã xóa / bỏ qua" : "Xóa / Bỏ qua"}</span>
            </Button>
          </CardContent>
        </Card>

        {/* Next session or Finish flow */}
        <Card data-slot="result-continue-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Tiếp tục hoặc kết thúc phòng</CardTitle>
            <CardDescription>
              {maxSessions === null
                ? "Phòng không giới hạn số phiên chụp. Chụp thêm phiên mới hoặc bấm Kết thúc để mở khóa Thư viện ảnh và Chỉnh ảnh."
                : withinSessionLimit
                  ? `Còn ${remainingSessions} phiên chụp trong giới hạn ${maxSessions} phiên của phòng.`
                  : `Phòng đã chạm giới hạn tối đa ${maxSessions} phiên chụp. Hãy bấm Kết thúc để chỉnh ảnh riêng.`}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-3">
            {roomEndedByHost ? (
              <p
                role="status"
                data-slot="result-room-ended-notice"
                className="rounded-md border border-border bg-secondary px-3 py-2 text-xs text-foreground"
              >
                Host đã kết thúc phòng chụp. Bạn vẫn có thể bấm <strong>Lưu để chỉnh sau</strong>{" "}
                hoặc <strong>Xóa / Bỏ qua</strong> trước khi chuyển sang Thư viện ảnh / Chỉnh ảnh.
              </p>
            ) : null}

            {canStartAnotherSession ? (
              <div className="space-y-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  disabled={!canHostCaptureNext || isFinishing}
                  data-slot="result-next-session-button"
                  onClick={onStartNextSession}
                  className="w-full"
                >
                  <Camera className="size-4" aria-hidden="true" />
                  <span>
                    {roomEndedByHost
                      ? "Phòng đã kết thúc"
                      : withinSessionLimit
                        ? "Chụp phiên tiếp"
                        : `Đã đạt giới hạn ${maxSessions} phiên`}
                  </span>
                </Button>
                {!withinSessionLimit && !roomEndedByHost ? (
                  <p
                    data-slot="result-session-limit-reached-note"
                    className="text-xs text-muted-foreground"
                  >
                    Phòng đã hoàn thành {completedSessions}/{maxSessions} phiên chụp tối đa.
                  </p>
                ) : null}
              </div>
            ) : !roomEndedByHost ? (
              <p className="rounded-md border border-border bg-secondary px-3 py-2 text-xs text-muted-foreground">
                Host điều phối chụp phiên tiếp theo. Bạn có thể bấm <strong>Kết thúc</strong> bất cứ
                lúc nào để mở khóa và tự chỉnh ảnh của mình.
              </p>
            ) : null}

            <div className="flex flex-col gap-2.5 border-t border-border pt-3">
              {requiresUnsavedConfirm ? (
                <p
                  role="status"
                  data-slot="result-unsaved-reminder"
                  className="flex items-start gap-2 rounded-md border border-border bg-secondary px-3 py-2 text-xs text-foreground"
                >
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Bạn chưa lưu strip phiên này. Hệ thống sẽ hỏi xác nhận khi bấm Kết thúc.
                  </span>
                </p>
              ) : null}

              <Button
                type="button"
                variant="default"
                size="lg"
                disabled={isFinishing}
                aria-haspopup={requiresUnsavedConfirm ? "dialog" : undefined}
                data-slot="result-finish-session-button"
                onClick={() => requestFinish(savedDraftId ? "studio" : "gallery")}
                className="w-full"
              >
                {isFinishing ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : savedDraftId ? (
                  <SlidersHorizontal className="size-4" aria-hidden="true" />
                ) : (
                  <LogOut className="size-4" aria-hidden="true" />
                )}
                <span>
                  {isFinishing
                    ? "Đang kết thúc phiên…"
                    : savedDraftId
                      ? "Kết thúc & Mở Chỉnh ảnh"
                      : "Kết thúc"}
                </span>
              </Button>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={isFinishing}
                  aria-haspopup={requiresUnsavedConfirm ? "dialog" : undefined}
                  data-slot="result-finish-gallery-button"
                  onClick={() => requestFinish("gallery")}
                >
                  <Images className="size-4" aria-hidden="true" />
                  <span>Kết thúc → Thư viện ảnh</span>
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={isFinishing}
                  aria-haspopup={requiresUnsavedConfirm ? "dialog" : undefined}
                  data-slot="result-finish-studio-button"
                  onClick={() => requestFinish("studio")}
                >
                  <SlidersHorizontal className="size-4" aria-hidden="true" />
                  <span>Kết thúc → Chỉnh ảnh</span>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Dialog open={discardConfirmOpen} onOpenChange={setDiscardConfirmOpen}>
        <DialogContent data-slot="discard-confirm-dialog">
          <DialogHeader>
            <DialogTitle>Xóa / Bỏ qua strip phiên này?</DialogTitle>
            <DialogDescription>
              Strip vừa chụp sẽ không được lưu vào Thư viện ảnh. Thao tác này chỉ áp dụng trên máy
              của bạn và không thể hoàn tác.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              data-slot="discard-cancel-button"
              onClick={() => setDiscardConfirmOpen(false)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="destructive"
              data-slot="discard-confirm-button"
              onClick={() => {
                setDiscardConfirmOpen(false);
                onDiscardStrip();
              }}
            >
              Xác nhận bỏ qua
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={unsavedFinishTarget !== null}
        onOpenChange={(open) => {
          if (!open) setUnsavedFinishTarget(null);
        }}
      >
        <DialogContent data-slot="finish-unsaved-dialog">
          <DialogHeader>
            <DialogTitle>Bạn chưa lưu strip phiên này</DialogTitle>
            <DialogDescription>
              Nếu kết thúc ngay mà chưa bấm Lưu để chỉnh sau, strip vừa chụp sẽ không có trong Thư
              viện ảnh của bạn.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col gap-2 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              data-slot="finish-unsaved-cancel"
              onClick={() => setUnsavedFinishTarget(null)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="destructive"
              data-slot="finish-unsaved-confirm"
              onClick={() => {
                const target = unsavedFinishTarget ?? "gallery";
                setUnsavedFinishTarget(null);
                if (target === "studio") {
                  onFinishToStudio();
                } else {
                  onFinishToGallery();
                }
              }}
            >
              Kết thúc không lưu
            </Button>
            <Button
              type="button"
              variant="default"
              data-slot="finish-unsaved-save-and-finish"
              onClick={() => {
                const target = unsavedFinishTarget ?? "gallery";
                setUnsavedFinishTarget(null);
                if (onSaveAndFinish) {
                  onSaveAndFinish(target);
                  return;
                }
                onSaveDraft();
                if (target === "studio") {
                  onFinishToStudio();
                } else {
                  onFinishToGallery();
                }
              }}
            >
              <Save className="size-4" aria-hidden="true" />
              <span>Lưu &amp; Kết thúc</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
