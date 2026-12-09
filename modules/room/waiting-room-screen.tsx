"use client";

import * as React from "react";
import { CameraOff, Clock, Loader2, LogOut, ShieldCheck } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/core/ui";

export interface WaitingRoomScreenProps {
  roomCode: string;
  currentIdentity: string;
  hostIdentity: string | null;
  onLeaveRoom: () => void;
  isLeaving?: boolean;
}

/**
 * Teams/Zoom-style waiting room shown to members after joining via `/api/rooms/join`
 * until the host clicks Accept. Keeps camera off and blocks access to lobby/capture UI.
 */
export function WaitingRoomScreen({
  roomCode,
  currentIdentity,
  hostIdentity,
  onLeaveRoom,
  isLeaving = false,
}: WaitingRoomScreenProps) {
  return (
    <main
      data-slot="room-waiting-screen"
      className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-4 py-12 sm:px-6"
    >
      <Card className="w-full">
        <CardHeader className="space-y-3 text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full border border-border bg-secondary text-foreground">
            <Clock className="size-6" aria-hidden="true" />
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Badge variant="secondary" data-slot="waiting-room-status-badge">
              Phòng chờ duyệt
            </Badge>
            <Badge variant="outline" data-slot="waiting-room-code">
              Mã phòng: {roomCode}
            </Badge>
          </div>
          <CardTitle className="font-display text-2xl font-bold tracking-tight">
            Đang chờ host duyệt vào phòng
          </CardTitle>
          <CardDescription className="mx-auto max-w-md leading-relaxed">
            Yêu cầu tham gia của bạn ({currentIdentity}) đã gửi tới{" "}
            <strong>{hostIdentity ?? "host"}</strong>. Màn hình sẽ tự động mở lobby ngay khi host
            bấm <strong>Accept</strong>.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-3">
          <div className="flex items-start gap-3 rounded-lg border border-border bg-secondary/60 p-3.5 text-sm text-muted-foreground">
            <CameraOff className="mt-0.5 size-4 shrink-0 text-foreground" aria-hidden="true" />
            <span>
              Camera của bạn hiện đang <strong>tắt</strong> và chưa phát video trong phòng chờ. Sau
              khi được duyệt vào lobby, bạn có thể kiểm tra camera và bấm <strong>READY</strong>.
            </span>
          </div>

          <div className="flex items-start gap-3 rounded-lg border border-border bg-background p-3.5 text-sm text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-foreground" aria-hidden="true" />
            <span>
              Hai mục <strong>Thư viện ảnh</strong> và <strong>Chỉnh ảnh</strong> đang tạm khóa để
              giữ kết nối phòng chờ ổn định.
            </span>
          </div>
        </CardContent>

        <CardFooter className="flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:justify-between">
          <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            <span>Đang đợi phản hồi từ host…</span>
          </span>
          <Button
            type="button"
            variant="destructive"
            disabled={isLeaving}
            data-slot="waiting-leave-room-button"
            onClick={onLeaveRoom}
            className="w-full sm:w-auto"
          >
            {isLeaving ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="size-4" aria-hidden="true" />
            )}
            <span>{isLeaving ? "Đang rời phòng…" : "Rời phòng"}</span>
          </Button>
        </CardFooter>
      </Card>
    </main>
  );
}
