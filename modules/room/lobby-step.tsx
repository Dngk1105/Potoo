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
  LogOut,
  Mic,
  MicOff,
  QrCode,
  Share2,
  SwitchCamera,
  Unlock,
  UserCheck,
  UserMinus,
  Users,
  X,
} from "lucide-react";
import type { RemoteMediaTrack, RoomParticipant } from "@/core/contracts";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  cn,
  type CameraPermissionErrorReason,
} from "@/core/ui";
import { CameraPermissionDialog } from "./camera-permission-dialog";
import { RoomQrCode } from "./qr-code-svg";
import { RemoteParticipantVideo } from "./remote-participant-video";
import { buildRoomInviteUrl } from "./room-api";
import {
  canAdmitMoreParticipants,
  canHostStartFromLobby,
  canKickTargetParticipant,
  getAssignedSlotsForIdentity,
  getRoundCountForFrame,
  normalizeTargetParticipantCount,
  resolveSlotAssignments,
  type CameraFacingMode,
  type FrameLayoutKind,
  type RoomFramePreset,
  type RoomPermissions,
} from "./types";

function getLobbySlotGridClass(layout: FrameLayoutKind): string {
  switch (layout) {
    case "slots-4":
    case "slots-6":
    case "slots-8":
      return "grid grid-cols-1 gap-3 sm:grid-cols-2";
    case "slots-2":
    case "slots-3":
    default:
      return "mx-auto grid w-full max-w-md grid-cols-1 gap-3";
  }
}

function LobbyLocalPreviewVideo({
  stream,
  primaryVideoRef,
  isPrimaryRefHolder,
  cameraActive,
  cameraFacingMode,
  slotIndex,
}: {
  stream: MediaStream | null;
  primaryVideoRef: React.RefObject<HTMLVideoElement | null>;
  isPrimaryRefHolder: boolean;
  cameraActive: boolean;
  cameraFacingMode: CameraFacingMode;
  slotIndex: number;
}) {
  const localElementRef = React.useRef<HTMLVideoElement | null>(null);

  React.useEffect(() => {
    const element = localElementRef.current;
    if (!element) return;
    const desiredStream = cameraActive ? stream : null;
    if (desiredStream && element.srcObject !== desiredStream) {
      element.srcObject = desiredStream;
    } else if (!desiredStream && element.srcObject !== null) {
      element.srcObject = null;
    }
    if (desiredStream && element.paused && typeof element.play === "function") {
      void element.play().catch(() => {
        // Autoplay promise rejection is safe to ignore on muted inline previews.
      });
    }
  }, [cameraActive, stream]);

  const setRef = React.useCallback(
    (element: HTMLVideoElement | null) => {
      localElementRef.current = element;
      if (isPrimaryRefHolder) {
        primaryVideoRef.current = element;
      }
    },
    [isPrimaryRefHolder, primaryVideoRef],
  );

  return (
    <video
      ref={setRef}
      autoPlay
      muted
      playsInline
      data-slot="lobby-local-video"
      data-slot-index={slotIndex}
      className={cn(
        "h-full w-full object-cover",
        cameraFacingMode === "user" && "-scale-x-100",
        !cameraActive && "hidden",
      )}
    />
  );
}

export interface LobbyShareDialogBodyProps {
  roomCode: string;
  inviteUrl: string;
  copiedPin: boolean;
  copiedLink: boolean;
  onCopyPin: () => void;
  onCopyLink: () => void;
}

/** Room sharing content rendered inside the Lobby QR/invite popup Dialog (and testable in SSR). */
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
  slotAssignments?: readonly (string | null)[];
  permissions: RoomPermissions;
  isRoomLocked: boolean;
  onToggleLockRoom: () => void;
  onAcceptPending: (identity: string) => void;
  onRejectPending: (identity: string) => void;
  onKickParticipant: (identity: string) => void;
}

/** Admitted member list (with assigned slots) + host waiting-room approval queue. */
export function LobbyMembersDialogBody({
  roomCode,
  currentIdentity,
  hostIdentity,
  requiredCount,
  admittedParticipants,
  pendingParticipants,
  readyByIdentity,
  camEnabledByIdentity,
  slotAssignments,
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
              Mọi người · {admittedCount}/{requiredCount}
            </span>
          </div>
          <Badge variant={admittedCount === requiredCount ? "default" : "outline"}>
            {admittedCount === requiredCount
              ? "Đủ người"
              : `Thiếu ${Math.max(0, requiredCount - admittedCount)}`}
          </Badge>
        </div>

        <ul data-slot="lobby-admitted-list" className="max-h-72 space-y-2 overflow-y-auto pr-1">
          {admittedParticipants.map((participant) => {
            const isSelf = participant.identity === currentIdentity;
            const isHost =
              hostIdentity !== null
                ? participant.identity === hostIdentity
                : participant.attributes.role === "host";
            const isParticipantReady = Boolean(readyByIdentity[participant.identity]);
            const camOn = Boolean(camEnabledByIdentity[participant.identity]);
            const assignedSlots = slotAssignments
              ? getAssignedSlotsForIdentity(slotAssignments, participant.identity)
              : [];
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
                    {slotAssignments ? (
                      <Badge
                        variant={assignedSlots.length > 0 ? "secondary" : "outline"}
                        data-slot="lobby-participant-slots-badge"
                        data-assigned-slots={assignedSlots.join(",")}
                      >
                        {assignedSlots.length > 0 ? `Slot ${assignedSlots.join(", ")}` : "Chờ slot"}
                      </Badge>
                    ) : null}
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
                ? "Phòng cấu hình 1 người — bấm Sẵn sàng để bắt đầu chụp."
                : `Chưa có ai ở Phòng chờ. Bấm Chia sẻ hoặc Mã QR (${roomCode}) để bạn bè vào.`}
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
  slotAssignments?: readonly (string | null)[];
  onAssignSlot?: (slotIndex: number, identity: string) => void;
  localStream?: MediaStream | null;
  remoteTracksByIdentity?: Readonly<Record<string, RemoteMediaTrack>>;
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
  onLeaveRoom?: () => void;
  isLeaving?: boolean;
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
 * Step 02 (Lobby — matching `#scr-lobby-d` in `wireframes-photobooth.html`):
 * - Appbar: Room name + config summary, PIN badge, Quick Share dropdown (Copy link / Copy PIN / QR), QR button, Rời phòng
 * - 3-column body:
 *   1) Mọi người (admitted list with assigned slots + host waiting queue)
 *   2) Strip xem trước (live camera preview per frame slot + host slot assignee selector)
 *   3) Sẵn sàng & Bắt đầu chụp (Sẵn sàng toggle + Host Start Capture gated on exact `x` + all Ready)
 * - Bottom media dock: camera toggle, mic toggle, front/rear camera switch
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
  slotAssignments,
  onAssignSlot,
  localStream = null,
  remoteTracksByIdentity = {},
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
  onLeaveRoom,
  isLeaving = false,
  onCopyPin,
  onCopyInviteLink,
  origin: explicitOrigin,
}: LobbyStepProps) {
  const [qrDialogOpen, setQrDialogOpen] = React.useState(false);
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
  const resolvedAssignments = React.useMemo(
    () => resolveSlotAssignments(admittedParticipants, fixedRounds, slotAssignments),
    [admittedParticipants, fixedRounds, slotAssignments],
  );
  const firstLocalSlotIndex = resolvedAssignments.findIndex(
    (identity) => identity === currentIdentity,
  );
  const inviteUrl = buildRoomInviteUrl(resolvedOrigin, { roomId, pin: roomPin ?? undefined });
  const facingLabel = cameraFacingMode === "environment" ? "Cam sau" : "Cam trước";
  const roomDisplayTitle = hostIdentity ? `Room của ${hostIdentity}` : `Room ${roomCode}`;
  const sessionSummaryLabel =
    maxSessions === null
      ? `Không giới hạn (${completedSessions})`
      : `${completedSessions}/${maxSessions} phiên`;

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
      {/* Top Lobby Appbar matching #scr-lobby-d: Room title + config summary, PIN badge, Quick Share + QR, Leave */}
      <header
        data-slot="lobby-appbar"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-card-foreground"
      >
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display truncate text-base font-bold text-foreground sm:text-lg">
              {roomDisplayTitle}
            </h1>
            {permissions.canManageRoom && pendingParticipants.length > 0 ? (
              <Badge variant="default" data-slot="lobby-pending-count-badge">
                +{pendingParticipants.length} chờ duyệt
              </Badge>
            ) : null}
          </div>
          <p data-slot="lobby-appbar-summary" className="text-xs text-muted-foreground">
            {requiredCount} người · {activeFrame.label} ({fixedRounds} slot) · {sessionSummaryLabel}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" data-slot="lobby-appbar-pin" className="font-mono text-xs">
            PIN {roomCode}
          </Badge>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                size="sm"
                variant="outline"
                data-slot="lobby-quick-share-button"
              >
                <Share2 className="size-4" aria-hidden="true" />
                <span>{copiedLink ? "Đã copy link" : copiedPin ? "Đã copy PIN" : "Chia sẻ"}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" data-slot="lobby-quick-share-menu">
              <DropdownMenuItem
                data-slot="lobby-quick-copy-link"
                onSelect={() => {
                  void handleCopyLinkClick();
                }}
              >
                <Link2 className="size-4" aria-hidden="true" />
                <span>{copiedLink ? "Đã copy link mời" : "Copy link mời"}</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                data-slot="lobby-quick-copy-pin"
                onSelect={() => {
                  void handleCopyPinClick();
                }}
              >
                <Copy className="size-4" aria-hidden="true" />
                <span>{copiedPin ? "Đã copy mã PIN" : `Copy mã PIN (${roomCode})`}</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                data-slot="lobby-quick-open-qr"
                onSelect={() => {
                  setQrDialogOpen(true);
                }}
              >
                <QrCode className="size-4" aria-hidden="true" />
                <span>Mở mã QR</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-haspopup="dialog"
            data-slot="lobby-open-qr-dialog-button"
            onClick={() => setQrDialogOpen(true)}
          >
            <QrCode className="size-4" aria-hidden="true" />
            <span>Mã QR</span>
          </Button>

          {onLeaveRoom ? (
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={isLeaving}
              data-slot="lobby-leave-room-button"
              onClick={onLeaveRoom}
            >
              <LogOut className="size-4" aria-hidden="true" />
              <span>{isLeaving ? "Đang rời…" : "Rời phòng"}</span>
            </Button>
          ) : null}
        </div>
      </header>

      {/* 3-Column Lobby Body matching #scr-lobby-d (stacked cleanly on mobile) */}
      <div
        data-slot="lobby-3col-grid"
        className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12"
      >
        {/* Column 1: Mọi người + Host waiting queue */}
        <Card data-slot="lobby-members-column" className="lg:col-span-3">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Mọi người ({admittedCount}/{requiredCount})
            </CardTitle>
            <CardDescription>Trạng thái sẵn sàng, camera và slot được gán.</CardDescription>
          </CardHeader>
          <CardContent>
            <LobbyMembersDialogBody
              roomCode={roomCode}
              currentIdentity={currentIdentity}
              hostIdentity={hostIdentity}
              requiredCount={requiredCount}
              admittedParticipants={admittedParticipants}
              pendingParticipants={pendingParticipants}
              readyByIdentity={readyByIdentity}
              camEnabledByIdentity={camEnabledByIdentity}
              slotAssignments={resolvedAssignments}
              permissions={permissions}
              isRoomLocked={isRoomLocked}
              onToggleLockRoom={onToggleLockRoom}
              onAcceptPending={onAcceptPending}
              onRejectPending={onRejectPending}
              onKickParticipant={onKickParticipant}
            />
          </CardContent>
        </Card>

        {/* Column 2: Strip xem trước & gán người vào từng slot */}
        <Card data-slot="lobby-strip-preview-card" className="lg:col-span-6">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">Strip xem trước · {activeFrame.label}</CardTitle>
                <CardDescription>
                  {permissions.canManageRoom
                    ? "Mặc định chia vòng tròn. Host có thể chọn hoặc đổi người chụp cho từng slot."
                    : "Thứ tự chụp từng slot đang được đồng bộ từ host."}
                </CardDescription>
              </div>
              <Badge variant="outline">
                {fixedRounds} slot · {fixedRounds} round
              </Badge>
            </div>
          </CardHeader>

          <CardContent>
            {/* Keep primary local <video> mounted offscreen if currentIdentity has 0 assigned slots */}
            {firstLocalSlotIndex === -1 ? (
              <video ref={videoRef} autoPlay muted playsInline className="hidden" />
            ) : null}

            <div
              data-slot="lobby-slot-preview-grid"
              data-layout={activeFrame.id}
              className={getLobbySlotGridClass(activeFrame.id)}
            >
              {activeFrame.manifest.slots.map((slot, index) => {
                const assignedIdentity = resolvedAssignments[index] ?? null;
                const isSelfSlot =
                  assignedIdentity !== null && assignedIdentity === currentIdentity;
                const remoteTrack =
                  assignedIdentity && !isSelfSlot
                    ? remoteTracksByIdentity[assignedIdentity]
                    : undefined;
                const slotCamOn = assignedIdentity
                  ? isSelfSlot
                    ? cameraActive
                    : Boolean(remoteTrack || camEnabledByIdentity[assignedIdentity])
                  : false;

                return (
                  <div
                    key={`${activeFrame.id}-lobby-slot-${slot.x}-${slot.y}-${index}`}
                    data-slot="lobby-slot-card"
                    data-slot-index={index}
                    data-assigned-identity={assignedIdentity ?? ""}
                    data-camera-state={slotCamOn ? "on" : "off"}
                    className="flex flex-col gap-2 rounded-lg border border-border bg-secondary/45 p-2"
                  >
                    <div className="relative aspect-4/3 w-full overflow-hidden rounded-md border border-border bg-muted">
                      {isSelfSlot ? (
                        <LobbyLocalPreviewVideo
                          stream={localStream}
                          primaryVideoRef={videoRef}
                          isPrimaryRefHolder={index === firstLocalSlotIndex}
                          cameraActive={cameraActive}
                          cameraFacingMode={cameraFacingMode}
                          slotIndex={index}
                        />
                      ) : remoteTrack && slotCamOn && assignedIdentity ? (
                        <RemoteParticipantVideo
                          identity={assignedIdentity}
                          track={remoteTrack}
                          effectId="original"
                          dataSlot="lobby-remote-video"
                        />
                      ) : null}

                      {!slotCamOn ? (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-1 p-3 text-center text-muted-foreground">
                          <CameraOff className="size-5 opacity-60" aria-hidden="true" />
                          <p className="text-xs font-medium text-foreground">
                            {isSelfSlot
                              ? "Camera của bạn đang tắt"
                              : assignedIdentity
                                ? `${assignedIdentity} chưa bật camera`
                                : "Chưa gán người"}
                          </p>
                        </div>
                      ) : null}

                      <div className="pointer-events-none absolute top-2 left-2 flex max-w-5/6 items-center gap-1.5">
                        <Badge
                          variant="default"
                          data-slot="lobby-slot-badge"
                          className="truncate shadow-xs"
                        >
                          Slot {index + 1} · {assignedIdentity ?? "Trống"}
                        </Badge>
                      </div>
                    </div>

                    {permissions.canManageRoom &&
                    onAssignSlot &&
                    admittedParticipants.length > 0 ? (
                      <label className="flex items-center justify-between gap-2 text-xs">
                        <span className="shrink-0 font-medium text-muted-foreground">
                          Slot {index + 1}
                        </span>
                        <select
                          aria-label={`Chọn người cho Slot ${index + 1}`}
                          data-slot="lobby-slot-assignee-select"
                          data-slot-index={index}
                          value={assignedIdentity ?? ""}
                          onChange={(event) => onAssignSlot(index, event.target.value)}
                          className="min-h-8 min-w-0 flex-1 rounded-md border border-border bg-card px-2 py-1 text-xs font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {admittedParticipants.map((participant) => (
                            <option key={participant.identity} value={participant.identity}>
                              {participant.identity}
                              {participant.identity === currentIdentity ? " (Bạn)" : ""}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : (
                      <p
                        data-slot="lobby-slot-readonly-assignee"
                        className="truncate px-1 text-xs font-medium text-muted-foreground"
                      >
                        Slot {index + 1} · {assignedIdentity ?? "Chưa gán"}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Column 3: Sẵn sàng & Bắt đầu chụp */}
        <Card data-slot="lobby-readiness-card" className="lg:col-span-3">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">Sẵn sàng</CardTitle>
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
            {/* Compact configuration summary badges */}
            <div data-slot="lobby-config-badges" className="flex flex-wrap items-center gap-1.5">
              <Badge variant="secondary" data-slot="lobby-summary-count">
                {requiredCount} người
              </Badge>
              <Badge variant="outline" data-slot="lobby-summary-frame">
                {activeFrame.label} · {fixedRounds} round
              </Badge>
              <Badge variant="outline" data-slot="lobby-summary-sessions">
                {sessionSummaryLabel}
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
                  <span>Sẵn sàng (bấm để Chờ)</span>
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

      {/* QR / Quick Share Popup Dialog triggered from Lobby appbar */}
      <Dialog open={qrDialogOpen} onOpenChange={setQrDialogOpen}>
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
    </section>
  );
}
