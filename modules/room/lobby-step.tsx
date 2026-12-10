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
  Copy,
  Crown,
  Link2,
  Lock,
  Mic,
  MicOff,
  QrCode,
  SwitchCamera,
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
  cn,
  type CameraPermissionErrorReason,
} from "@/core/ui";
import { CameraPermissionDialog } from "./camera-permission-dialog";
import { RoomQrCode } from "./qr-code-svg";
import { buildRoomInviteUrl } from "./room-api";
import { StripPreview } from "./strip-preview";
import {
  canAdmitMoreParticipants,
  canHostStartFromLobby,
  canKickTargetParticipant,
  getRoundCountForFrame,
  normalizeTargetParticipantCount,
  type CameraFacingMode,
  type RoomFramePreset,
  type RoomPermissions,
} from "./types";

export interface LobbyShareDialogBodyProps {
  roomCode: string;
  inviteUrl: string;
  copiedPin: boolean;
  copiedLink: boolean;
  onCopyPin: () => void;
  onCopyLink: () => void;
}

/** Room sharing content rendered inside the Lobby invite popup Dialog (and directly testable in SSR). */
export function LobbyShareDialogBody({
  roomCode,
  inviteUrl,
  copiedPin,
  copiedLink,
  onCopyPin,
  onCopyLink,
}: LobbyShareDialogBodyProps) {
  return (
    <div data-slot="lobby-share-card" className="flex flex-col items-center gap-4">
      <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-secondary px-3.5 py-2.5">
        <div>
          <p className="text-xs font-medium text-muted-foreground">Mã PIN phòng</p>
          <code
            data-slot="lobby-share-pin"
            className="font-mono text-2xl font-bold tracking-widest text-foreground"
          >
            {roomCode}
          </code>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            data-slot="lobby-copy-pin-button"
            onClick={onCopyPin}
          >
            {copiedPin ? (
              <Check className="size-4" aria-hidden="true" />
            ) : (
              <Copy className="size-4" aria-hidden="true" />
            )}
            <span>{copiedPin ? "Đã copy" : "Copy PIN"}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="default"
            data-slot="lobby-copy-link-button"
            onClick={onCopyLink}
          >
            {copiedLink ? (
              <Check className="size-4" aria-hidden="true" />
            ) : (
              <Link2 className="size-4" aria-hidden="true" />
            )}
            <span>{copiedLink ? "Đã copy link" : "Copy link mời"}</span>
          </Button>
        </div>
      </div>

      <RoomQrCode value={inviteUrl} label={`Mã QR mời vào phòng ${roomCode}`} className="p-3" />
    </div>
  );
}

export interface LobbyMembersDialogBodyProps {
  roomCode: string;
  currentIdentity: string;
  hostIdentity: string | null;
  requiredCount: number;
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
}

/** Admitted member list + host waiting-room approval queue rendered inside Lobby members Dialog. */
export function LobbyMembersDialogBody({
  roomCode,
  currentIdentity,
  hostIdentity,
  requiredCount,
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
}: LobbyMembersDialogBodyProps) {
  const admittedCount = admittedParticipants.length;
  const canAdmitMore = canAdmitMoreParticipants(admittedCount, requiredCount);

  return (
    <div className="flex flex-col gap-4">
      <div data-slot="lobby-admitted-list-card" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Users className="size-4" aria-hidden="true" />
            <span>
              Trong phòng ({admittedCount}/{requiredCount})
            </span>
          </div>
          <Badge variant={admittedCount === requiredCount ? "default" : "outline"}>
            {admittedCount === requiredCount
              ? "Đủ người"
              : `Thiếu ${Math.max(0, requiredCount - admittedCount)}`}
          </Badge>
        </div>

        <ul data-slot="lobby-admitted-list" className="max-h-60 space-y-2 overflow-y-auto pr-1">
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
                    <span className="truncate text-sm font-semibold text-foreground">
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
                    <Badge
                      variant={isParticipantReady ? "accent" : "outline"}
                      data-slot="lobby-participant-ready-badge"
                      data-ready={isParticipantReady ? "true" : "false"}
                    >
                      {isParticipantReady ? "Sẵn sàng" : "Chờ"}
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
      </div>

      {permissions.canManageRoom ? (
        <div data-slot="host-waiting-queue" className="space-y-3 border-t border-border pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Clock className="size-4" aria-hidden="true" />
              <span>Hàng chờ duyệt ({pendingParticipants.length})</span>
            </div>
            <Badge variant={canAdmitMore ? "outline" : "secondary"}>
              {canAdmitMore
                ? `Còn ${requiredCount - admittedCount} chỗ`
                : `Đã đủ ${requiredCount}/${requiredCount}`}
            </Badge>
          </div>

          {pendingParticipants.length === 0 ? (
            <p
              data-slot="waiting-queue-empty"
              className="rounded-lg border border-dashed border-border bg-secondary/40 px-3.5 py-3 text-xs text-muted-foreground"
            >
              {requiredCount === 1
                ? "Phòng cấu hình 1 người — bạn có thể bấm Sẵn sàng và bắt đầu chụp ngay."
                : `Chưa có ai ở Phòng chờ. Mở Mời bạn (QR/PIN) với mã ${roomCode} để bạn bè vào hàng chờ.`}
            </p>
          ) : (
            <ul data-slot="waiting-queue-list" className="max-h-56 space-y-2 overflow-y-auto pr-1">
              {pendingParticipants.map((member) => (
                <li
                  key={member.identity}
                  data-slot="waiting-member-row"
                  data-identity={member.identity}
                  className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-border bg-secondary/45 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {member.identity}
                    </p>
                    <p className="text-xs text-muted-foreground">Đang ở Phòng chờ</p>
                  </div>

                  <div className="flex items-center gap-1.5">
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
        </div>
      ) : null}
    </div>
  );
}

export interface LobbyStepProps {
  roomId: string;
  roomCode: string;
  roomPin?: string | null;
  currentIdentity: string;
  hostIdentity: string | null;
  targetParticipantCount: number;
  activeFrame: RoomFramePreset;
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
  cameraActive: boolean;
  cameraLoading: boolean;
  cameraFacingMode?: CameraFacingMode;
  cameraErrorReason: CameraPermissionErrorReason | null;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  onToggleCamera: () => void;
  onSwitchCamera?: () => void;
  onRetryCamera: () => void;
  onDismissCameraError?: () => void;
  micEnabled: boolean;
  onToggleMic: () => void;
  localReady: boolean;
  onToggleReady: () => void;
  onStartCapture: () => void;
  onCopyPin?: () => void;
  onCopyInviteLink?: () => void;
  /** Optional origin override (defaults to active client window.location.origin via useSyncExternalStore). */
  origin?: string;
}

const subscribeNoop = () => () => {};
const getClientOriginSnapshot = () =>
  typeof window !== "undefined" && window.location?.origin
    ? window.location.origin
    : "https://potoo.app";
const getServerOriginSnapshot = () => "https://potoo.app";

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall back to textarea copy below for HTTP LAN / restricted contexts.
    }
  }
  if (typeof document === "undefined") {
    return false;
  }
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Step 02 (Lobby): Focused 2-card layout + bottom media control dock:
 * - Card 1: Local camera preview & compact StripPreview, with header popup buttons for
 *   "Mời bạn (QR/PIN)" (LobbyShareDialogBody) and "Thành viên (x/y)" (LobbyMembersDialogBody)
 * - Card 2: Compact locked-config badges, "Sẵn sàng" toggle, and Host "Bắt đầu chụp" CTA
 *   gated on exact `x` admitted participants AND all admitted participants Ready.
 */
export function LobbyStep({
  roomId,
  roomCode,
  roomPin = null,
  currentIdentity,
  hostIdentity,
  targetParticipantCount,
  activeFrame,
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
  cameraActive,
  cameraLoading,
  cameraFacingMode = "user",
  cameraErrorReason,
  videoRef,
  onToggleCamera,
  onSwitchCamera,
  onRetryCamera,
  onDismissCameraError,
  micEnabled,
  onToggleMic,
  localReady,
  onToggleReady,
  onStartCapture,
  onCopyPin,
  onCopyInviteLink,
  origin: explicitOrigin,
}: LobbyStepProps) {
  const [shareDialogOpen, setShareDialogOpen] = React.useState(false);
  const [membersDialogOpen, setMembersDialogOpen] = React.useState(false);
  const [copiedPin, setCopiedPin] = React.useState(false);
  const [copiedLink, setCopiedLink] = React.useState(false);
  const pinTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const linkTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const clientOrigin = React.useSyncExternalStore(
    subscribeNoop,
    getClientOriginSnapshot,
    getServerOriginSnapshot,
  );
  const resolvedOrigin = explicitOrigin ?? clientOrigin;

  React.useEffect(() => {
    return () => {
      if (pinTimerRef.current) clearTimeout(pinTimerRef.current);
      if (linkTimerRef.current) clearTimeout(linkTimerRef.current);
    };
  }, []);

  const requiredCount = normalizeTargetParticipantCount(targetParticipantCount, 2);
  const admittedCount = admittedParticipants.length;
  const readyCount = admittedParticipants.filter((participant) =>
    Boolean(readyByIdentity[participant.identity]),
  ).length;
  const allAdmittedReady =
    admittedCount > 0 &&
    admittedParticipants.every((participant) => Boolean(readyByIdentity[participant.identity]));

  const canStartCapture = canHostStartFromLobby({
    canManageRoom: permissions.canManageRoom,
    admittedCount,
    targetParticipantCount: requiredCount,
    readyCount,
    allAdmittedReady,
  });

  const fixedRounds = getRoundCountForFrame(activeFrame);
  const inviteUrl = buildRoomInviteUrl(resolvedOrigin, { roomId, pin: roomPin ?? undefined });
  const facingLabel = cameraFacingMode === "environment" ? "Cam sau" : "Cam trước";

  const startGateReason = React.useMemo(() => {
    if (admittedCount < requiredCount) {
      return `Cần đủ đúng ${requiredCount} người trong Lobby (hiện có ${admittedCount}/${requiredCount}).`;
    }
    if (admittedCount > requiredCount) {
      return `Số người đang vượt mức cấu hình (${admittedCount}/${requiredCount}).`;
    }
    if (!allAdmittedReady || readyCount < requiredCount) {
      return `Chờ tất cả ${requiredCount} thành viên bấm Sẵn sàng (${readyCount}/${requiredCount}).`;
    }
    return null;
  }, [admittedCount, allAdmittedReady, readyCount, requiredCount]);

  const handleCopyPinClick = async () => {
    const rawCode = roomPin?.trim() || roomCode;
    await copyTextToClipboard(rawCode);
    onCopyPin?.();
    setCopiedPin(true);
    if (pinTimerRef.current) clearTimeout(pinTimerRef.current);
    pinTimerRef.current = setTimeout(() => {
      setCopiedPin(false);
      pinTimerRef.current = null;
    }, 1800);
  };

  const handleCopyLinkClick = async () => {
    await copyTextToClipboard(inviteUrl);
    onCopyInviteLink?.();
    setCopiedLink(true);
    if (linkTimerRef.current) clearTimeout(linkTimerRef.current);
    linkTimerRef.current = setTimeout(() => {
      setCopiedLink(false);
      linkTimerRef.current = null;
    }, 1800);
  };

  return (
    <section
      data-slot="room-step-lobby"
      data-target-count={requiredCount}
      data-facing-mode={cameraFacingMode}
      data-camera-error-dialog={cameraErrorReason ? "open" : "closed"}
      className="flex flex-col gap-5"
    >
      {/* Focused 2-card Lobby grid (secondary share & member queue live inside Dialog popups) */}
      <div
        data-slot="lobby-main-grid"
        className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12"
      >
        {/* CORE CARD 1: Camera preview + Compact StripPreview + Dialog triggers */}
        <Card data-slot="lobby-strip-preview-card" className="lg:col-span-7">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">Xem trước camera &amp; strip</CardTitle>
                <CardDescription>
                  Kiểm tra khung hình, mời bạn qua QR/PIN và duyệt thành viên vào Lobby.
                </CardDescription>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-haspopup="dialog"
                  data-slot="lobby-open-share-dialog-button"
                  onClick={() => setShareDialogOpen(true)}
                >
                  <QrCode className="size-4" aria-hidden="true" />
                  <span>Mời bạn (QR/PIN)</span>
                </Button>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-haspopup="dialog"
                  data-slot="lobby-open-members-dialog-button"
                  onClick={() => setMembersDialogOpen(true)}
                >
                  <Users className="size-4" aria-hidden="true" />
                  <span>
                    Thành viên ({admittedCount}/{requiredCount})
                  </span>
                  {permissions.canManageRoom && pendingParticipants.length > 0 ? (
                    <Badge variant="default" data-slot="lobby-pending-count-badge">
                      +{pendingParticipants.length} chờ
                    </Badge>
                  ) : null}
                </Button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="grid grid-cols-1 items-start gap-4 sm:grid-cols-12">
            {/* Local camera monitor */}
            <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-border bg-muted sm:col-span-7">
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                data-slot="lobby-local-video"
                className={cn(
                  "h-full w-full object-cover",
                  cameraFacingMode === "user" && "-scale-x-100",
                  !cameraActive && "hidden",
                )}
              />
              {!cameraActive ? (
                <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 p-3 text-center text-muted-foreground">
                  <CameraOff className="size-6 opacity-60" aria-hidden="true" />
                  <p className="text-xs font-medium text-foreground">Camera đang tắt</p>
                  <p className="text-xs">Dùng thanh điều khiển bên dưới để bật camera.</p>
                </div>
              ) : null}
              <div className="pointer-events-none absolute top-2 left-2 flex items-center gap-1.5">
                <Badge variant="outline" className="bg-background/85">
                  {facingLabel}
                </Badge>
              </div>
            </div>

            {/* Compact layout StripPreview */}
            <div className="flex flex-col items-center sm:col-span-5">
              <StripPreview
                preset={activeFrame}
                shots={[]}
                effectId="original"
                roomCode={roomCode}
                caption="Phô tô bút"
                size="compact"
              />
            </div>
          </CardContent>
        </Card>

        {/* CORE CARD 2: Compact locked-config badges + Readiness + Start Capture CTA */}
        <Card data-slot="lobby-readiness-card" className="lg:col-span-5">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">Trạng thái sẵn sàng</CardTitle>
              <Badge
                variant={allAdmittedReady && admittedCount === requiredCount ? "default" : "accent"}
                data-slot="lobby-ready-summary"
              >
                {readyCount}/{requiredCount} Sẵn sàng
              </Badge>
            </div>
            <CardDescription>
              Mọi thành viên bấm Sẵn sàng để báo hiệu đã vào vị trí chụp.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {/* Locked configuration summary badges */}
            <div data-slot="lobby-config-badges" className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary" data-slot="lobby-summary-count">
                {requiredCount} người
              </Badge>
              <Badge variant="outline" data-slot="lobby-summary-frame">
                {activeFrame.label} · {fixedRounds} round
              </Badge>
              <Badge variant="outline" data-slot="lobby-summary-sessions">
                {maxSessions === null
                  ? `Không giới hạn (${completedSessions})`
                  : `${completedSessions}/${maxSessions} phiên`}
              </Badge>
            </div>

            <Button
              type="button"
              variant={localReady ? "secondary" : "outline"}
              size="lg"
              aria-pressed={localReady}
              data-slot="lobby-ready-button"
              onClick={onToggleReady}
              className="w-full"
            >
              {localReady ? (
                <>
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                  <span>Sẵn sàng (bấm để chuyển Chờ)</span>
                </>
              ) : (
                <>
                  <Circle className="size-4" aria-hidden="true" />
                  <span>Bấm Sẵn sàng</span>
                </>
              )}
            </Button>

            {permissions.canManageRoom ? (
              <div className="space-y-2 border-t border-border pt-4">
                <Button
                  type="button"
                  variant="default"
                  size="lg"
                  disabled={!canStartCapture}
                  data-slot="lobby-start-capture-button"
                  onClick={onStartCapture}
                  className="w-full"
                >
                  <span>
                    Bắt đầu chụp ({readyCount}/{requiredCount})
                  </span>
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Button>
                {startGateReason ? (
                  <p
                    role="status"
                    data-slot="lobby-start-gate-reason"
                    className="rounded-md border border-border bg-secondary px-3 py-2 text-xs text-muted-foreground"
                  >
                    {startGateReason}
                  </p>
                ) : (
                  <p
                    role="status"
                    data-slot="lobby-start-ready-note"
                    className="rounded-md border border-border bg-secondary px-3 py-2 text-xs font-medium text-foreground"
                  >
                    Đã đủ {requiredCount}/{requiredCount} người và tất cả sẵn sàng. Bấm Bắt đầu chụp
                    để vào booth.
                  </p>
                )}
              </div>
            ) : (
              <p
                data-slot="lobby-member-wait-capture-hint"
                className="rounded-md border border-border bg-secondary px-3 py-2.5 text-xs text-muted-foreground"
              >
                Chờ <strong>host</strong> bấm <strong>Bắt đầu chụp</strong> khi đủ {requiredCount}{" "}
                người và tất cả đã <strong>Sẵn sàng</strong>.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Media Control Dock */}
      <div
        data-slot="lobby-media-dock"
        className="sticky bottom-3 z-30 mx-auto flex w-full max-w-2xl flex-wrap items-center justify-center gap-2 rounded-xl border border-border bg-card/95 p-2.5 shadow-sm backdrop-blur-xs sm:justify-between sm:px-4"
      >
        <div className="flex flex-wrap items-center justify-center gap-2">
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
                <span>Tắt camera</span>
              </>
            ) : (
              <>
                <CameraOff className="size-4" aria-hidden="true" />
                <span>{cameraLoading ? "Đang mở…" : "Bật camera"}</span>
              </>
            )}
          </Button>

          <Button
            type="button"
            variant={micEnabled ? "secondary" : "outline"}
            aria-pressed={micEnabled}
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
            variant="outline"
            disabled={cameraLoading || !onSwitchCamera}
            data-slot="lobby-switch-camera"
            aria-label={
              cameraFacingMode === "user" ? "Đổi sang camera sau" : "Đổi sang camera trước"
            }
            onClick={onSwitchCamera}
          >
            <SwitchCamera className="size-4" aria-hidden="true" />
            <span>{cameraFacingMode === "user" ? "Cam sau" : "Cam trước"}</span>
          </Button>
        </div>

        <Badge variant="outline" className="hidden sm:inline-flex">
          {facingLabel}
        </Badge>
      </div>

      <CameraPermissionDialog
        errorReason={cameraErrorReason}
        isRetrying={cameraLoading}
        onRetry={onRetryCamera}
        onClose={onDismissCameraError ?? (() => {})}
      />

      {/* Popup Dialog 1: Room share PIN / invite link / QR */}
      <Dialog open={shareDialogOpen} onOpenChange={setShareDialogOpen}>
        <DialogContent data-slot="lobby-share-dialog" className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Chia sẻ phòng ({roomCode})</DialogTitle>
            <DialogDescription>
              Quét mã QR bằng điện thoại hoặc gửi mã PIN 6 số để bạn bè vào Phòng chờ duyệt.
            </DialogDescription>
          </DialogHeader>
          <LobbyShareDialogBody
            roomCode={roomCode}
            inviteUrl={inviteUrl}
            copiedPin={copiedPin}
            copiedLink={copiedLink}
            onCopyPin={() => {
              void handleCopyPinClick();
            }}
            onCopyLink={() => {
              void handleCopyLinkClick();
            }}
          />
        </DialogContent>
      </Dialog>

      {/* Popup Dialog 2: Admitted members + Host waiting-room approval queue */}
      <Dialog open={membersDialogOpen} onOpenChange={setMembersDialogOpen}>
        <DialogContent
          data-slot="lobby-members-dialog"
          className="max-h-screen overflow-y-auto sm:max-w-lg"
        >
          <DialogHeader>
            <DialogTitle>Thành viên &amp; Hàng chờ duyệt</DialogTitle>
            <DialogDescription>
              Cần đủ đúng {requiredCount} người đã duyệt trong Lobby trước khi host bắt đầu chụp.
            </DialogDescription>
          </DialogHeader>
          <LobbyMembersDialogBody
            roomCode={roomCode}
            currentIdentity={currentIdentity}
            hostIdentity={hostIdentity}
            requiredCount={requiredCount}
            admittedParticipants={admittedParticipants}
            pendingParticipants={pendingParticipants}
            readyByIdentity={readyByIdentity}
            camEnabledByIdentity={camEnabledByIdentity}
            permissions={permissions}
            isRoomLocked={isRoomLocked}
            onToggleLockRoom={onToggleLockRoom}
            onAcceptPending={onAcceptPending}
            onRejectPending={onRejectPending}
            onKickParticipant={onKickParticipant}
          />
        </DialogContent>
      </Dialog>
    </section>
  );
}
