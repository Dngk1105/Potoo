"use client";

import * as React from "react";
import {
  ArrowRight,
  Camera,
  CameraOff,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Crown,
  Lock,
  Mic,
  MicOff,
  Monitor,
  QrCode,
  Unlock,
  UserCheck,
  UserMinus,
  Users,
  X,
} from "lucide-react";
import type { RoomParticipant } from "@/core/contracts";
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
  DialogHeader,
  DialogTitle,
  type CameraPermissionErrorReason,
} from "@/core/ui";
import { CameraPermissionDialog } from "./camera-permission-dialog";
import { RoomQrCode } from "./qr-code-svg";
import { ROOM_MAX_SESSIONS_OPTIONS, buildRoomInviteUrl } from "./room-api";
import {
  MAX_ROOM_PARTICIPANTS,
  canAdmitMoreParticipants,
  canKickTargetParticipant,
  type RoomPermissions,
} from "./types";

export interface LobbyStepProps {
  roomId: string;
  roomCode: string;
  currentIdentity: string;
  hostIdentity: string | null;
  admittedParticipants: readonly RoomParticipant[];
  pendingParticipants: readonly RoomParticipant[];
  readyByIdentity: Readonly<Record<string, boolean>>;
  camEnabledByIdentity: Readonly<Record<string, boolean>>;
  permissions: RoomPermissions;
  isRoomLocked: boolean;
  onToggleLockRoom: () => void;
  onAcceptPending: (identity: string) => void;
  onRejectPending: (identity: string) => void;
  onKickParticipant: (identity: string) => void;
  maxSessions: number | null;
  completedSessions: number;
  onChangeMaxSessions: (maxSessions: number | null) => void;
  cameraActive: boolean;
  cameraLoading: boolean;
  isVirtualCamera?: boolean;
  cameraErrorReason: CameraPermissionErrorReason | null;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  onToggleCamera: () => void;
  onStartVirtualCamera?: () => void;
  onRetryCamera: () => void;
  onDismissCameraError?: () => void;
  micEnabled: boolean;
  onToggleMic: () => void;
  localReady: boolean;
  onToggleReady: () => void;
  onProceedToFrame: () => void;
  origin?: string;
}

/**
 * Step 01 (Lobby): Host approves waiting-room members (Accept / Reject), configures session limit,
 * and admitted participants check camera/mic and report READY before Host selects a frame layout.
 */
export function LobbyStep({
  roomId,
  roomCode,
  currentIdentity,
  hostIdentity,
  admittedParticipants,
  pendingParticipants,
  readyByIdentity,
  camEnabledByIdentity,
  permissions,
  isRoomLocked,
  onToggleLockRoom,
  onAcceptPending,
  onRejectPending,
  onKickParticipant,
  maxSessions,
  completedSessions,
  onChangeMaxSessions,
  cameraActive,
  cameraLoading,
  isVirtualCamera = false,
  cameraErrorReason,
  videoRef,
  onToggleCamera,
  onStartVirtualCamera,
  onRetryCamera,
  onDismissCameraError,
  micEnabled,
  onToggleMic,
  localReady,
  onToggleReady,
  onProceedToFrame,
  origin = "https://potoo.app",
}: LobbyStepProps) {
  const [qrOpen, setQrOpen] = React.useState(false);

  const admittedCount = admittedParticipants.length;
  const canAdmitMore = canAdmitMoreParticipants(admittedCount);
  const readyCount = admittedParticipants.filter((participant) =>
    Boolean(readyByIdentity[participant.identity]),
  ).length;
  const inviteUrl = buildRoomInviteUrl(origin, { roomId });

  return (
    <section
      data-slot="room-step-lobby"
      data-camera-error-dialog={cameraErrorReason ? "open" : "closed"}
      className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12"
    >
      {/* Left/Main column: Camera check, READY, and Host Waiting Room queue */}
      <div className="flex flex-col gap-5 lg:col-span-7">
        {/* Host waiting room approval queue */}
        {permissions.canManageRoom ? (
          <Card data-slot="host-waiting-queue">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Clock className="size-4 text-foreground" aria-hidden="true" />
                  <span>Phòng chờ duyệt ({pendingParticipants.length})</span>
                </CardTitle>
                <Badge variant={canAdmitMore ? "outline" : "destructive"}>
                  Lobby {admittedCount}/{MAX_ROOM_PARTICIPANTS} người
                </Badge>
              </div>
              <CardDescription>
                Duyệt thành viên vào lobby trước khi họ bật camera và tham gia chụp.
              </CardDescription>
            </CardHeader>

            <CardContent>
              {pendingParticipants.length === 0 ? (
                <p
                  data-slot="waiting-queue-empty"
                  className="rounded-lg border border-dashed border-border bg-secondary/40 px-4 py-3 text-sm text-muted-foreground"
                >
                  Chưa có thành viên nào đang chờ duyệt. Gửi mã phòng <strong>{roomCode}</strong>{" "}
                  hoặc mở mã QR để mời tối đa {MAX_ROOM_PARTICIPANTS} người.
                </p>
              ) : (
                <ul data-slot="waiting-queue-list" className="space-y-2.5">
                  {pendingParticipants.map((member) => (
                    <li
                      key={member.identity}
                      data-slot="waiting-member-row"
                      data-identity={member.identity}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-secondary/45 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {member.identity}
                        </p>
                        <p className="text-xs text-muted-foreground">Đang chờ duyệt vào lobby</p>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="default"
                          disabled={!canAdmitMore}
                          data-slot="waiting-accept-button"
                          data-target-identity={member.identity}
                          onClick={() => onAcceptPending(member.identity)}
                        >
                          <Check className="size-4" aria-hidden="true" />
                          <span>Accept</span>
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          data-slot="waiting-reject-button"
                          data-target-identity={member.identity}
                          onClick={() => onRejectPending(member.identity)}
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        >
                          <X className="size-4" aria-hidden="true" />
                          <span>Từ chối</span>
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        ) : null}

        {/* Self camera preview & device check */}
        <Card data-slot="lobby-device-card">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-lg">Kiểm tra camera &amp; báo READY</CardTitle>
                <CardDescription>
                  Bật camera kiểm tra góc quay và bấm READY trước khi host chuyển sang chọn khung
                  ảnh.
                </CardDescription>
              </div>
              <Badge variant="accent" data-slot="lobby-ready-summary">
                {readyCount}/{Math.max(1, admittedCount)} đã READY
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-border bg-muted">
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                data-slot="lobby-local-video"
                className={cameraActive ? "h-full w-full object-cover" : "hidden"}
              />
              {!cameraActive ? (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center text-muted-foreground">
                  <CameraOff className="size-7 opacity-60" aria-hidden="true" />
                  <p className="font-display text-sm font-semibold text-foreground">
                    Camera chưa bật
                  </p>
                  <p className="max-w-xs text-xs">
                    Bấm <strong>Bật camera</strong> để kiểm tra khung hình trước khi chụp.
                  </p>
                </div>
              ) : null}
              {cameraActive && isVirtualCamera ? (
                <Badge
                  variant="secondary"
                  className="absolute top-3 left-3"
                  data-slot="lobby-virtual-camera-badge"
                >
                  Test cam
                </Badge>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                type="button"
                variant={cameraActive ? "secondary" : "outline"}
                disabled={cameraLoading}
                data-slot="lobby-camera-toggle"
                onClick={onToggleCamera}
              >
                {cameraActive ? (
                  <>
                    <Camera className="size-4" aria-hidden="true" />
                    {isVirtualCamera ? "Tắt camera giả lập" : "Tắt camera"}
                  </>
                ) : (
                  <>
                    <CameraOff className="size-4" aria-hidden="true" />
                    {cameraLoading ? "Đang mở camera…" : "Bật camera"}
                  </>
                )}
              </Button>

              {onStartVirtualCamera && !cameraActive ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={cameraLoading}
                  data-slot="lobby-virtual-camera-button"
                  onClick={onStartVirtualCamera}
                >
                  <Monitor className="size-4" aria-hidden="true" />
                  <span>Camera giả lập (Test)</span>
                </Button>
              ) : null}

              <Button
                type="button"
                variant={micEnabled ? "secondary" : "outline"}
                data-slot="lobby-mic-toggle"
                onClick={onToggleMic}
              >
                {micEnabled ? (
                  <>
                    <Mic className="size-4" aria-hidden="true" />
                    <span>Micro bật</span>
                  </>
                ) : (
                  <>
                    <MicOff className="size-4" aria-hidden="true" />
                    <span>Micro tắt</span>
                  </>
                )}
              </Button>

              <Button
                type="button"
                variant={localReady ? "default" : "outline"}
                aria-pressed={localReady}
                data-slot="lobby-ready-button"
                onClick={onToggleReady}
              >
                {localReady ? (
                  <>
                    <CheckCircle2 className="size-4" aria-hidden="true" />
                    <span>Đã READY</span>
                  </>
                ) : (
                  <>
                    <Circle className="size-4" aria-hidden="true" />
                    <span>Báo READY</span>
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Right column: Admitted members, Session Limit settings, QR invite, and Proceed CTA */}
      <aside className="flex flex-col gap-5 lg:col-span-5">
        <Card data-slot="lobby-admitted-list-card">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="size-4 text-foreground" aria-hidden="true" />
                <span>
                  Trong lobby ({admittedCount}/{MAX_ROOM_PARTICIPANTS})
                </span>
              </CardTitle>
              <Button
                type="button"
                size="sm"
                variant="outline"
                data-slot="lobby-open-qr-button"
                onClick={() => setQrOpen(true)}
              >
                <QrCode className="size-4" aria-hidden="true" />
                <span>Mã QR</span>
              </Button>
            </div>
            <CardDescription>
              Chỉ các thành viên đã vào lobby mới tham gia chọn khung ảnh và chụp.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-3">
            <ul data-slot="lobby-admitted-list" className="space-y-2">
              {admittedParticipants.map((participant) => {
                const isSelf = participant.identity === currentIdentity;
                const isHost =
                  hostIdentity !== null
                    ? participant.identity === hostIdentity
                    : participant.attributes.role === "host";
                const isParticipantReady = Boolean(readyByIdentity[participant.identity]);
                const camOn = Boolean(camEnabledByIdentity[participant.identity]);
                const canKickThis = canKickTargetParticipant({
                  userId: currentIdentity,
                  hostId: hostIdentity,
                  target: participant,
                });

                return (
                  <li
                    key={participant.identity}
                    data-slot="lobby-admitted-row"
                    data-identity={participant.identity}
                    className="flex flex-col gap-2 rounded-lg border border-border bg-muted/45 p-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate text-sm font-medium text-foreground">
                          {participant.identity}
                        </span>
                        {isSelf ? <Badge variant="outline">Bạn</Badge> : null}
                      </div>
                      <Badge variant={isHost ? "default" : "secondary"}>
                        {isHost ? (
                          <>
                            <Crown className="size-3" aria-hidden="true" />
                            host
                          </>
                        ) : (
                          <>
                            <UserCheck className="size-3" aria-hidden="true" />
                            member
                          </>
                        )}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={isParticipantReady ? "accent" : "outline"}>
                          {isParticipantReady ? "READY" : "Chờ"}
                        </Badge>
                        <Badge variant="outline">{camOn ? "Bật cam" : "Tắt cam"}</Badge>
                      </div>

                      {canKickThis ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          data-slot="room-kick-button"
                          data-target-identity={participant.identity}
                          onClick={() => onKickParticipant(participant.identity)}
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        >
                          <UserMinus className="size-3.5" aria-hidden="true" />
                          <span>Kick</span>
                        </Button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>

            {permissions.canLockRoom ? (
              <Button
                type="button"
                size="sm"
                variant={isRoomLocked ? "secondary" : "outline"}
                data-slot="room-lock-button"
                aria-pressed={isRoomLocked}
                onClick={onToggleLockRoom}
                className="w-full"
              >
                {isRoomLocked ? (
                  <>
                    <Unlock className="size-4" aria-hidden="true" />
                    <span>Mở khóa phòng</span>
                  </>
                ) : (
                  <>
                    <Lock className="size-4" aria-hidden="true" />
                    <span>Khóa phòng</span>
                  </>
                )}
              </Button>
            ) : null}
          </CardContent>
        </Card>

        {/* Session limit config (Host editable, Member read-only) */}
        <Card data-slot="lobby-session-limit-card">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base">Giới hạn phiên chụp</CardTitle>
              <Badge variant="outline" data-slot="lobby-session-count-badge">
                {maxSessions === null
                  ? `Đã chụp ${completedSessions} · Không giới hạn`
                  : `Đã chụp ${completedSessions}/${maxSessions} phiên`}
              </Badge>
            </div>
            <CardDescription>
              {permissions.canManageRoom
                ? "Cấu hình số phiên chụp tối đa cho phòng này."
                : "Host cấu hình số phiên chụp tối đa của phòng."}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div
              role="group"
              aria-label="Giới hạn số phiên chụp của phòng"
              data-slot="lobby-max-sessions-group"
              className="flex flex-wrap gap-1.5"
            >
              {ROOM_MAX_SESSIONS_OPTIONS.map((option) => {
                const selected = maxSessions === option.value;
                return (
                  <Button
                    key={option.label}
                    type="button"
                    size="sm"
                    variant={selected ? "default" : "outline"}
                    disabled={!permissions.canManageRoom}
                    aria-pressed={selected}
                    data-slot="lobby-max-session-option"
                    data-max-sessions={option.value === null ? "unlimited" : String(option.value)}
                    onClick={() => onChangeMaxSessions(option.value)}
                  >
                    {option.label}
                  </Button>
                );
              })}
            </div>

            {permissions.canManageRoom ? (
              <Button
                type="button"
                variant="default"
                size="lg"
                data-slot="lobby-proceed-frame"
                onClick={onProceedToFrame}
                className="w-full"
              >
                <span>Chọn khung ảnh ({admittedCount} người)</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            ) : (
              <p
                data-slot="lobby-member-wait-frame-hint"
                className="rounded-md border border-border bg-secondary px-3 py-2 text-xs text-muted-foreground"
              >
                Chờ <strong>host</strong> chọn khung ảnh để chuyển sang bước tiếp theo.
              </p>
            )}
          </CardContent>
        </Card>
      </aside>

      <CameraPermissionDialog
        errorReason={cameraErrorReason}
        isRetrying={cameraLoading}
        onRetry={onRetryCamera}
        onClose={onDismissCameraError ?? (() => {})}
        onUseVirtualCamera={onStartVirtualCamera}
      />

      <Dialog open={qrOpen} onOpenChange={setQrOpen}>
        <DialogContent data-slot="lobby-qr-dialog" className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Mã QR mời vào phòng</DialogTitle>
            <DialogDescription>
              Quét mã bằng camera điện thoại để vào phòng chờ duyệt.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center gap-3 py-2">
            <RoomQrCode value={inviteUrl} label={`Mã QR phòng ${roomCode}`} />
            <p className="font-mono text-xl font-bold tracking-widest text-foreground">
              {roomCode}
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
