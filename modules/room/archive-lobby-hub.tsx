"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Check, Copy, Link2, Loader2, Lock, LogIn, QrCode, Users } from "lucide-react";
import type { AuthPort } from "@/core/contracts";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  StepBar,
  useToast,
} from "@/core/ui";
import { RoomQrCode } from "./qr-code-svg";
import {
  ROOM_MAX_PARTICIPANTS,
  ROOM_MAX_SESSIONS_OPTIONS,
  buildRoomEnterHref,
  buildRoomInviteUrl,
  createRoomAction,
  formatRoomPinDisplay,
  joinRoomAction,
  parseRoomMode,
  resolveRoomLobbyPermissions,
  updateRoomSettingsAction,
  type CreatedRoomInfo,
  type RoomMode,
} from "./room-api";
import { setMockRoomMaxSessions, setMockRoomMode } from "./mock-room-store";
import { getRoomBrowserAuthPort } from "./room-auth";
import { ROOM_FLOW_STEPS } from "./types";

export type ActiveRoomSummary = {
  readonly roomId: string;
  readonly pin?: string;
  readonly mode?: RoomMode;
  readonly displayName?: string;
};

export type ArchiveLobbyHubViewProps = {
  /** Legacy prop kept optional for compatibility. */
  defaultMode?: RoomMode;
  /** Optional pre-filled PIN or roomId from an invite link (`/room?roomId=...` or `/room?pin=...`). */
  initialPin?: string;
  /** Active room loaded on `/room?roomId=...` from an invite link. */
  activeRoom?: ActiveRoomSummary | null;
  /** Optional pre-populated created room card (useful for previews and SSR tests). */
  initialCreatedRoom?: CreatedRoomInfo | null;
  /**
   * Explicit userId override for permission evaluation via `can()`.
   * When omitted, resolves automatically from browser AuthPort.
   */
  userId?: string | null;
  /** Optional AuthPort injection for testing or custom wiring. */
  authPort?: AuthPort | null;
  /** Optional room lock/kick state forwarded to `can({ action: "join-room" })`. */
  isRoomLocked?: boolean;
  isUserKicked?: boolean;
  /** Explicit origin for invite URL & QR generation (defaults to window.location.origin). */
  origin?: string;
  /** Navigation callback when entering a room (defaults to router.push). */
  onNavigate?: (href: string) => void;
  /** Custom fetch implementation for API calls (useful in unit tests). */
  fetchImpl?: typeof fetch;
  /** Current path hint for `/login?next=...` redirect when signed out. */
  currentPath?: string;
};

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
      // Fall back to textarea copy below.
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

export function ArchiveLobbyHubView({
  initialPin = "",
  activeRoom = null,
  initialCreatedRoom = null,
  userId: explicitUserId,
  authPort: injectedAuthPort,
  isRoomLocked = false,
  isUserKicked = false,
  origin: explicitOrigin,
  onNavigate,
  fetchImpl,
  currentPath = "/room",
}: ArchiveLobbyHubViewProps) {
  const { toast } = useToast();
  const [displayName, setDisplayName] = React.useState("");
  const [maxSessions, setMaxSessions] = React.useState<number | null>(null);
  const [joinCodeDraft, setJoinCodeDraft] = React.useState<string | null>(null);
  const joinCode = joinCodeDraft ?? initialPin;
  const [joinError, setJoinError] = React.useState<string | null>(null);
  const [createError, setCreateError] = React.useState<string | null>(null);
  const [isCreating, setIsCreating] = React.useState(false);
  const [isJoining, setIsJoining] = React.useState(false);
  const [createdRoom, setCreatedRoom] = React.useState<CreatedRoomInfo | null>(initialCreatedRoom);
  const [qrRoom, setQrRoom] = React.useState<{
    roomId: string;
    pin: string;
    displayName?: string;
  } | null>(null);
  const [copiedTarget, setCopiedTarget] = React.useState<string | null>(null);
  const [dismissedRoomId, setDismissedRoomId] = React.useState<string | null>(null);

  const clientOrigin = React.useSyncExternalStore(
    subscribeNoop,
    getClientOriginSnapshot,
    getServerOriginSnapshot,
  );
  const resolvedOrigin = explicitOrigin ?? clientOrigin;

  const hasExplicitUser = explicitUserId !== undefined;
  const resolvedAuthPort = React.useMemo(
    () => (hasExplicitUser ? null : (injectedAuthPort ?? getRoomBrowserAuthPort())),
    [hasExplicitUser, injectedAuthPort],
  );
  const [subscribedUserId, setSubscribedUserId] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (hasExplicitUser || !resolvedAuthPort) {
      return;
    }

    let active = true;

    void resolvedAuthPort
      .currentUser()
      .then((user) => {
        if (active) {
          setSubscribedUserId(user?.id ?? null);
        }
      })
      .catch(() => {
        if (active) {
          setSubscribedUserId(null);
        }
      });

    const unsubscribe = resolvedAuthPort.onChange((user) => {
      if (active) {
        setSubscribedUserId(user?.id ?? null);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [hasExplicitUser, resolvedAuthPort]);

  const authUserId = hasExplicitUser ? explicitUserId : subscribedUserId;

  const permissions = React.useMemo(
    () =>
      resolveRoomLobbyPermissions({
        userId: authUserId,
        hasInvite: true,
        isLocked: isRoomLocked,
        isKicked: isUserKicked,
      }),
    [authUserId, isRoomLocked, isUserKicked],
  );

  const loginHref = React.useMemo(() => {
    const nextTarget = activeRoom?.roomId
      ? `/room?roomId=${encodeURIComponent(activeRoom.roomId)}`
      : initialPin
        ? `/room?pin=${encodeURIComponent(initialPin)}`
        : currentPath || "/room";
    return `/login?next=${encodeURIComponent(nextTarget)}`;
  }, [activeRoom, currentPath, initialPin]);

  const navigateTo = React.useCallback(
    (href: string) => {
      if (onNavigate) {
        onNavigate(href);
        return;
      }
      if (typeof window !== "undefined") {
        window.location.assign(href);
      }
    },
    [onNavigate],
  );

  const handleCopy = React.useCallback(
    async (value: string, key: string, toastTitle: string, toastDescription: string) => {
      const ok = await copyTextToClipboard(value);
      if (ok) {
        setCopiedTarget(key);
        toast({
          title: toastTitle,
          description: toastDescription,
          variant: "accent",
        });
        window.setTimeout(() => {
          setCopiedTarget((prev) => (prev === key ? null : prev));
        }, 2000);
      } else {
        toast({
          title: "Không sao chép được tự động",
          description: "Hãy chọn trực tiếp mã phòng hoặc link mời để sao chép.",
          variant: "destructive",
        });
      }
    },
    [toast],
  );

  const handleCreateRoom = React.useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();
      if (!permissions.canCreateRoom || isCreating) return;
      setCreateError(null);
      setIsCreating(true);

      const trimmedName = displayName.trim() || undefined;
      const result = await createRoomAction({
        mode: "group",
        displayName: trimmedName,
        fetchImpl,
      });

      if (!result.ok) {
        setIsCreating(false);
        setCreateError(result.message);
        toast({
          title: `Chưa tạo được room (${result.status})`,
          description: result.message,
          variant: "destructive",
        });
        return;
      }

      const created = result.data;
      setMockRoomMode(created.roomId, "group");
      setMockRoomMaxSessions(created.roomId, maxSessions);
      const initialSettings: Record<string, unknown> = {
        roomMode: "group",
        maxSessions,
        ...(authUserId ? { admittedIdentities: [authUserId] } : {}),
      };
      // Await initial settings PATCH so maxSessions & host admission persist before user enters lobby.
      await updateRoomSettingsAction(created.roomId, initialSettings, { fetchImpl }).catch(
        () => undefined,
      );
      setIsCreating(false);
      setCreatedRoom(created);

      toast({
        title: "Đã tạo phòng chụp mới",
        description: `Mã phòng ${formatRoomPinDisplay(created.pin)} sẵn sàng cho tối đa ${ROOM_MAX_PARTICIPANTS} người.`,
        variant: "accent",
      });
    },
    [authUserId, displayName, fetchImpl, isCreating, maxSessions, permissions.canCreateRoom, toast],
  );

  const executeJoinRoom = React.useCallback(
    async (rawTarget: string) => {
      if (!permissions.canJoinRoom || isJoining) return;
      setJoinError(null);
      setIsJoining(true);

      const result = await joinRoomAction(rawTarget, { fetchImpl });

      setIsJoining(false);

      if (!result.ok) {
        setJoinError(result.message);
        toast({
          title: `Chưa thể vào room (${result.status})`,
          description: result.message,
          variant: "destructive",
        });
        return;
      }

      const joined = result.data;
      toast({
        title: "Đã gửi yêu cầu vào phòng",
        description: joined.pin
          ? `Đang chuyển vào phòng chờ cho mã ${formatRoomPinDisplay(joined.pin)}.`
          : "Đang chuyển vào phòng chờ để host duyệt.",
        variant: "accent",
      });
      navigateTo(
        buildRoomEnterHref({
          roomId: joined.roomId,
          displayName: displayName.trim() || undefined,
          step: "lobby",
        }),
      );
    },
    [displayName, fetchImpl, isJoining, navigateTo, permissions.canJoinRoom, toast],
  );

  const handleJoinRoom = React.useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();
      await executeJoinRoom(joinCode);
    },
    [executeJoinRoom, joinCode],
  );

  const showActiveRoomPanel = Boolean(activeRoom && dismissedRoomId !== activeRoom.roomId);
  const createdInviteUrl = createdRoom
    ? buildRoomInviteUrl(resolvedOrigin, { roomId: createdRoom.roomId, pin: createdRoom.pin })
    : "";
  const qrInviteUrl = qrRoom
    ? buildRoomInviteUrl(resolvedOrigin, { roomId: qrRoom.roomId, pin: qrRoom.pin })
    : "";

  return (
    <section
      data-slot="archive-lobby-hub"
      className="mx-auto flex w-full max-w-4xl flex-col items-center px-4 py-8 sm:px-6 sm:py-12"
    >
      {/* Active room invite banner when opening /room?roomId=... */}
      {showActiveRoomPanel && activeRoom ? (
        <div data-slot="active-room-banner" className="mb-8 flex w-full max-w-2xl flex-col gap-4">
          <StepBar
            steps={ROOM_FLOW_STEPS}
            currentStep="lobby"
            backHref="/"
            backLabel="Trang chủ"
            roomCode={
              activeRoom.pin ? formatRoomPinDisplay(activeRoom.pin) : activeRoom.roomId.slice(0, 8)
            }
            onCopyRoomCode={
              activeRoom.pin
                ? () =>
                    void handleCopy(
                      buildRoomInviteUrl(resolvedOrigin, {
                        roomId: activeRoom.roomId,
                        pin: activeRoom.pin,
                      }),
                      `step-${activeRoom.pin}`,
                      "Đã sao chép link mời room",
                      `Mã phòng ${formatRoomPinDisplay(activeRoom.pin!)} đã được lưu vào clipboard.`,
                    )
                : undefined
            }
          />

          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="default">Tối đa {ROOM_MAX_PARTICIPANTS} người</Badge>
                  <Badge variant="outline">Lời mời vào phòng</Badge>
                </div>
                {activeRoom.displayName ? (
                  <span className="text-sm font-medium text-muted-foreground">
                    Xin chào, {activeRoom.displayName}
                  </span>
                ) : null}
              </div>
              <CardTitle className="pt-1 text-xl">Tham gia phòng chụp</CardTitle>
              <CardDescription>
                Bấm Vào phòng để đứng ở phòng chờ; host sẽ duyệt bạn vào lobby trước khi bật camera.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="rounded-md border border-border bg-secondary px-4 py-2.5 text-secondary-foreground">
                <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                  Mã phòng
                </p>
                <p
                  data-slot="active-room-code"
                  className="font-mono text-2xl font-bold tracking-widest"
                >
                  {activeRoom.pin ? formatRoomPinDisplay(activeRoom.pin) : activeRoom.roomId}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {activeRoom.pin ? (
                  <>
                    <Button
                      variant="outline"
                      onClick={() =>
                        void handleCopy(
                          activeRoom.pin!,
                          `active-pin-${activeRoom.pin}`,
                          "Đã sao chép mã phòng",
                          `Mã phòng ${formatRoomPinDisplay(activeRoom.pin!)} sẵn sàng để gửi bạn bè.`,
                        )
                      }
                    >
                      {copiedTarget === `active-pin-${activeRoom.pin}` ? (
                        <Check className="size-4" aria-hidden="true" />
                      ) : (
                        <Copy className="size-4" aria-hidden="true" />
                      )}
                      <span>Copy</span>
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() =>
                        setQrRoom({
                          roomId: activeRoom.roomId,
                          pin: activeRoom.pin!,
                          displayName: activeRoom.displayName,
                        })
                      }
                    >
                      <QrCode className="size-4" aria-hidden="true" />
                      <span>Mã QR</span>
                    </Button>
                  </>
                ) : null}
                {permissions.canJoinRoom ? (
                  <Button
                    type="button"
                    variant="default"
                    disabled={isJoining}
                    onClick={() => void executeJoinRoom(activeRoom.roomId)}
                  >
                    {isJoining ? (
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <ArrowRight className="size-4" aria-hidden="true" />
                    )}
                    <span>Vào phòng</span>
                  </Button>
                ) : null}
                <Button variant="ghost" onClick={() => setDismissedRoomId(activeRoom.roomId)}>
                  Đổi phòng khác
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}

      <header data-slot="archive-lobby-header" className="mb-8 text-center">
        <h1
          data-slot="archive-lobby-title"
          className="font-display text-3xl leading-tight font-bold tracking-tight text-foreground sm:text-4xl"
        >
          Chụp ảnh
        </h1>
        <p className="mx-auto mt-2.5 max-w-lg text-sm text-muted-foreground sm:text-base">
          Tạo một phòng chụp duy nhất cho tối đa {ROOM_MAX_PARTICIPANTS} người hoặc nhập mã phòng để
          vào phòng chờ duyệt.
        </p>
        {initialPin ? (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <Badge data-slot="invite-prefill-badge" variant="secondary">
              Đã điền sẵn mã phòng {formatRoomPinDisplay(initialPin)}
            </Badge>
          </div>
        ) : null}
      </header>

      {/* Unified 2-card hub: 1 Create Room form (max 4 people) + 1 Join Room form */}
      <div className="grid w-full grid-cols-1 gap-6 md:grid-cols-2">
        {/* Create room card */}
        <Card data-slot="create-room-section" className="flex flex-col justify-between">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-xl">Tạo phòng mới</CardTitle>
              <Badge variant="outline" data-slot="room-capacity-badge">
                <Users className="size-3.5" aria-hidden="true" />
                Tối đa {ROOM_MAX_PARTICIPANTS} người
              </Badge>
            </div>
            <CardDescription>
              Mở room nhận mã PIN 6 số, link mời và mã QR. Host duyệt bạn bè vào lobby trước khi
              chọn khung ảnh.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {permissions.canCreateRoom ? (
              <form onSubmit={(event) => void handleCreateRoom(event)} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="create-room-display-name"
                    className="block text-sm font-medium text-foreground"
                  >
                    Tên hiển thị
                  </label>
                  <Input
                    id="create-room-display-name"
                    name="displayName"
                    placeholder="Nhập tên của bạn (tuỳ chọn)"
                    autoComplete="nickname"
                    maxLength={40}
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <span className="block text-sm font-medium text-foreground">
                    Giới hạn số phiên chụp
                  </span>
                  <div
                    role="group"
                    aria-label="Chọn giới hạn số phiên chụp"
                    data-slot="create-room-max-sessions"
                    className="flex flex-wrap gap-1.5"
                  >
                    {ROOM_MAX_SESSIONS_OPTIONS.map((option) => {
                      const active = maxSessions === option.value;
                      return (
                        <Button
                          key={option.label}
                          type="button"
                          size="sm"
                          variant={active ? "default" : "outline"}
                          aria-pressed={active}
                          onClick={() => setMaxSessions(option.value)}
                        >
                          {option.label}
                        </Button>
                      );
                    })}
                  </div>
                </div>

                <Button
                  type="submit"
                  variant="default"
                  size="lg"
                  data-slot="create-room-button"
                  disabled={isCreating}
                  className="w-full"
                >
                  {isCreating ? (
                    <>
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      <span>Đang tạo phòng…</span>
                    </>
                  ) : (
                    <span>Tạo phòng</span>
                  )}
                </Button>
              </form>
            ) : (
              <div
                data-slot="create-room-auth-gate"
                className="flex flex-col gap-3 rounded-lg border border-border bg-secondary p-4 text-secondary-foreground"
              >
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-foreground">
                    Đăng nhập để mở phòng chụp
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Tài khoản giúp lưu mã phòng, duyệt thành viên và lưu strip vào Thư viện ảnh.
                  </p>
                </div>
                <Button asChild variant="default" className="w-full">
                  <Link href={loginHref}>
                    <LogIn className="size-4" aria-hidden="true" />
                    <span>Đăng nhập</span>
                  </Link>
                </Button>
              </div>
            )}

            {createError ? (
              <p
                role="alert"
                data-slot="create-room-error"
                className="rounded-md border border-destructive/40 bg-background px-3 py-2 text-sm text-destructive"
              >
                {createError}
              </p>
            ) : null}

            {createdRoom ? (
              <div
                data-slot="created-room-card"
                className="space-y-3 rounded-lg border border-border bg-secondary/50 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-foreground">Mã phòng của bạn</span>
                  <Badge variant="secondary">Room đang mở</Badge>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-background px-3.5 py-2.5">
                  <code
                    data-slot="created-room-pin"
                    className="font-mono text-2xl font-bold tracking-widest text-foreground"
                  >
                    {formatRoomPinDisplay(createdRoom.pin)}
                  </code>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      data-slot="copy-room-code-button"
                      onClick={() =>
                        void handleCopy(
                          createdRoom.pin,
                          `pin-${createdRoom.pin}`,
                          "Đã sao chép mã phòng",
                          `Mã phòng ${formatRoomPinDisplay(createdRoom.pin)} đã ở trong clipboard.`,
                        )
                      }
                    >
                      {copiedTarget === `pin-${createdRoom.pin}` ? (
                        <Check className="size-4" aria-hidden="true" />
                      ) : (
                        <Copy className="size-4" aria-hidden="true" />
                      )}
                      <span>Copy</span>
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      data-slot="open-qr-dialog-button"
                      onClick={() => setQrRoom(createdRoom)}
                    >
                      <QrCode className="size-4" aria-hidden="true" />
                      <span>QR</span>
                    </Button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="truncate font-mono">{createdInviteUrl}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      void handleCopy(
                        createdInviteUrl,
                        `link-${createdRoom.pin}`,
                        "Đã sao chép link mời",
                        "Gửi link này để bạn bè vào thẳng phòng chờ.",
                      )
                    }
                  >
                    <Link2 className="size-3.5" aria-hidden="true" />
                    <span>Copy link</span>
                  </Button>
                </div>

                <Button
                  type="button"
                  variant="default"
                  data-slot="enter-created-room-button"
                  className="w-full"
                  onClick={() =>
                    navigateTo(
                      buildRoomEnterHref({
                        roomId: createdRoom.roomId,
                        displayName: createdRoom.displayName,
                        step: "lobby",
                      }),
                    )
                  }
                >
                  <span>Vào lobby chụp ảnh</span>
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Button>
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* Join room card */}
        <Card data-slot="join-room-section" className="flex flex-col justify-between">
          <CardHeader>
            <CardTitle className="text-xl">Vào phòng có sẵn</CardTitle>
            <CardDescription>
              Nhập mã PIN 6 số, UUID phòng hoặc dán link mời từ bạn bè. Bạn sẽ đợi tại phòng chờ cho
              tới khi host bấm Accept.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {permissions.canJoinRoom ? (
              <form onSubmit={(event) => void handleJoinRoom(event)} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="join-room-code-input"
                    className="block text-sm font-medium text-foreground"
                  >
                    Mã phòng
                  </label>
                  <Input
                    id="join-room-code-input"
                    name="roomCode"
                    inputMode="text"
                    autoComplete="off"
                    placeholder="Nhập mã 6 số (VD: 482910), UUID hoặc dán link mời"
                    aria-invalid={Boolean(joinError)}
                    value={joinCode}
                    onChange={(event) => {
                      setJoinCodeDraft(event.target.value);
                      if (joinError) setJoinError(null);
                    }}
                  />
                </div>

                <Button
                  type="submit"
                  variant="default"
                  size="lg"
                  data-slot="join-room-button"
                  disabled={isJoining}
                  className="w-full"
                >
                  {isJoining ? (
                    <>
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      <span>Đang vào phòng…</span>
                    </>
                  ) : (
                    <>
                      <span>Vào phòng</span>
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </>
                  )}
                </Button>
              </form>
            ) : (
              <div
                data-slot="join-room-permission-gate"
                className="flex flex-col gap-3 rounded-lg border border-border bg-secondary p-4 text-sm text-muted-foreground"
              >
                <div className="flex items-start gap-2">
                  <Lock className="mt-0.5 size-4 shrink-0 text-foreground" aria-hidden="true" />
                  <span>
                    {!authUserId
                      ? "Đăng nhập để nhập mã phòng và tham gia cùng bạn bè."
                      : isUserKicked
                        ? "Tài khoản hiện không có quyền vào lại room này."
                        : "Room đang khóa nên tạm thời không nhận thêm thành viên."}
                  </span>
                </div>
                {!authUserId ? (
                  <Button asChild variant="outline" size="sm" className="w-full">
                    <Link href={loginHref}>Đăng nhập</Link>
                  </Button>
                ) : null}
              </div>
            )}

            {joinError ? (
              <p
                role="alert"
                data-slot="join-room-error"
                className="rounded-md border border-destructive/40 bg-background px-3 py-2 text-sm text-destructive"
              >
                {joinError}
              </p>
            ) : null}
          </CardContent>

          <CardFooter className="border-t border-border pt-4 text-xs text-muted-foreground">
            Khi đã vào phòng chụp, hai mục Thư viện ảnh và Chỉnh ảnh sẽ tạm khóa để tránh gián đoạn
            kết nối camera.
          </CardFooter>
        </Card>
      </div>

      {/* Invite QR & Link Dialog */}
      <Dialog open={Boolean(qrRoom)} onOpenChange={(open) => !open && setQrRoom(null)}>
        <DialogContent data-slot="room-qr-dialog" className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Mời bạn vào phòng chụp</DialogTitle>
            <DialogDescription>
              Quét mã QR bằng camera điện thoại hoặc sao chép link mời để vào thẳng phòng chờ.
            </DialogDescription>
          </DialogHeader>

          {qrRoom ? (
            <div className="flex flex-col items-center gap-4 py-2">
              <RoomQrCode
                value={qrInviteUrl}
                label={`Mã QR mời vào room ${formatRoomPinDisplay(qrRoom.pin)}`}
              />

              <div className="w-full space-y-2 rounded-lg border border-border bg-secondary p-3.5 text-center">
                <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                  Mã phòng (Tối đa {ROOM_MAX_PARTICIPANTS} người)
                </p>
                <p
                  data-slot="qr-dialog-pin"
                  className="font-mono text-2xl font-bold tracking-widest text-foreground"
                >
                  {formatRoomPinDisplay(qrRoom.pin)}
                </p>
                <p
                  data-slot="qr-dialog-invite-url"
                  className="truncate rounded-md bg-background px-2.5 py-1.5 font-mono text-xs text-muted-foreground"
                >
                  {qrInviteUrl}
                </p>
              </div>
            </div>
          ) : null}

          <DialogFooter className="gap-2 sm:justify-between">
            {qrRoom ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    void handleCopy(
                      qrRoom.pin,
                      `dialog-pin-${qrRoom.pin}`,
                      "Đã sao chép mã phòng",
                      `Mã ${formatRoomPinDisplay(qrRoom.pin)} đã lưu vào clipboard.`,
                    )
                  }
                >
                  <Copy className="size-4" aria-hidden="true" />
                  <span>Copy mã phòng</span>
                </Button>
                <Button
                  type="button"
                  variant="default"
                  onClick={() =>
                    void handleCopy(
                      qrInviteUrl,
                      `dialog-link-${qrRoom.pin}`,
                      "Đã sao chép link mời",
                      "Dán link vào tin nhắn để mời bạn bè vào room.",
                    )
                  }
                >
                  <Link2 className="size-4" aria-hidden="true" />
                  <span>Copy link mời</span>
                </Button>
              </>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function ArchiveLobbyHubConnected(
  props: Omit<ArchiveLobbyHubViewProps, "initialPin" | "activeRoom" | "onNavigate">,
) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const roomIdParam = searchParams.get("roomId")?.trim() || "";
  const pinParam = searchParams.get("pin")?.trim() || "";
  const modeParam = parseRoomMode(searchParams.get("mode"), props.defaultMode ?? "group");
  const nameParam = searchParams.get("name")?.trim() || undefined;

  const activeRoom: ActiveRoomSummary | null = roomIdParam
    ? {
        roomId: roomIdParam,
        pin: pinParam || undefined,
        mode: modeParam,
        displayName: nameParam,
      }
    : null;

  return (
    <ArchiveLobbyHubView
      {...props}
      initialPin={roomIdParam ? "" : pinParam}
      activeRoom={activeRoom}
      onNavigate={(href) => router.push(href)}
    />
  );
}

function ArchiveLobbyHubSkeleton() {
  return (
    <div
      data-slot="archive-lobby-skeleton"
      className="mx-auto flex w-full max-w-4xl animate-pulse flex-col items-center gap-6 px-4 py-8 sm:py-12"
    >
      <div className="h-10 w-48 rounded-md bg-muted" />
      <div className="grid w-full grid-cols-1 gap-6 md:grid-cols-2">
        <div className="h-72 rounded-lg border border-border bg-card" />
        <div className="h-72 rounded-lg border border-border bg-card" />
      </div>
    </div>
  );
}

export type ArchiveLobbyHubProps = Omit<
  ArchiveLobbyHubViewProps,
  "initialPin" | "activeRoom" | "onNavigate"
>;

/**
 * Top-level unified room hub wrapped in Suspense for Next.js App Router.
 */
export function ArchiveLobbyHub(props: ArchiveLobbyHubProps) {
  return (
    <React.Suspense fallback={<ArchiveLobbyHubSkeleton />}>
      <ArchiveLobbyHubConnected {...props} />
    </React.Suspense>
  );
}
