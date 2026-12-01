"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Camera,
  Check,
  Copy,
  Link2,
  Loader2,
  Lock,
  LogIn,
  QrCode,
  User,
  Users,
  UsersRound,
} from "lucide-react";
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
  FolderTabs,
  FolderTabsContent,
  FolderTabsList,
  FolderTabsTrigger,
  Input,
  StepBar,
  useToast,
} from "@/core/ui";
import { RoomQrCode } from "./qr-code-svg";
import {
  ROOM_MODE_SPECS,
  buildRoomEnterHref,
  buildRoomInviteUrl,
  createRoomAction,
  formatRoomPinDisplay,
  joinRoomAction,
  parseRoomMode,
  resolveRoomLobbyPermissions,
  type CreatedRoomInfo,
  type RoomMode,
} from "./room-api";
import { getRoomBrowserAuthPort, hasPublicSupabaseConfig } from "./room-auth";

export type ActiveRoomSummary = {
  readonly roomId: string;
  readonly pin?: string;
  readonly mode: RoomMode;
  readonly displayName?: string;
};

export type ArchiveLobbyHubViewProps = {
  /** Initial folder tab selected on mount. */
  defaultMode?: RoomMode;
  /** Optional pre-filled PIN from an invite link (`/room?pin=482910`). */
  initialPin?: string;
  /** Active room loaded on `/room?roomId=...` after entering a room. */
  activeRoom?: ActiveRoomSummary | null;
  /** Optional pre-populated created room card (useful for previews and SSR tests). */
  initialCreatedRoom?: CreatedRoomInfo | null;
  /**
   * Explicit userId override for permission evaluation via `can()`.
   * When omitted, resolves automatically from browser AuthPort (or local dev mock offline).
   */
  userId?: string | null;
  /** Optional AuthPort injection for testing or custom wiring. */
  authPort?: AuthPort | null;
  /** Optional room lock/kick state forwarded to `can({ action: "join-room" })`. */
  isRoomLocked?: boolean;
  isUserKicked?: boolean;
  /** Enables local mock fallback when Supabase/API is offline in dev. */
  allowMockFallback?: boolean;
  /** Explicit origin for invite URL & QR generation (defaults to window.location.origin). */
  origin?: string;
  /** Navigation callback when entering a room (defaults to router.push). */
  onNavigate?: (href: string) => void;
  /** Custom fetch implementation for API calls (useful in unit tests). */
  fetchImpl?: typeof fetch;
  /** Current path hint for `/login?next=...` redirect when signed out. */
  currentPath?: string;
};

const DEV_LOCAL_USER_ID = "dev-local-user";

function isNonProductionRuntime(): boolean {
  return process.env.NODE_ENV !== "production";
}

function getModeLabel(mode: RoomMode): string {
  return ROOM_MODE_SPECS.find((spec) => spec.id === mode)?.label ?? "Chụp ảnh";
}

function renderModeIcon(mode: RoomMode) {
  switch (mode) {
    case "solo":
      return <User className="size-4" />;
    case "duo":
      return <Users className="size-4" />;
    case "group":
      return <UsersRound className="size-4" />;
  }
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
  defaultMode = "solo",
  initialPin = "",
  activeRoom = null,
  initialCreatedRoom = null,
  userId: explicitUserId,
  authPort: injectedAuthPort,
  isRoomLocked = false,
  isUserKicked = false,
  allowMockFallback,
  origin: explicitOrigin,
  onNavigate,
  fetchImpl,
  currentPath = "/room",
}: ArchiveLobbyHubViewProps) {
  const { toast } = useToast();
  const [selectedMode, setSelectedMode] = React.useState<RoomMode>(defaultMode);
  const [displayNames, setDisplayNames] = React.useState<Record<RoomMode, string>>({
    solo: "",
    duo: "",
    group: "",
  });
  const [joinCodeDraft, setJoinCodeDraft] = React.useState<string | null>(null);
  const joinCode = joinCodeDraft ?? initialPin;
  const [joinError, setJoinError] = React.useState<string | null>(null);
  const [createError, setCreateError] = React.useState<string | null>(null);
  const [isCreating, setIsCreating] = React.useState(false);
  const [isJoining, setIsJoining] = React.useState(false);
  const [createdRooms, setCreatedRooms] = React.useState<
    Partial<Record<RoomMode, CreatedRoomInfo>>
  >(() => (initialCreatedRoom ? { [initialCreatedRoom.mode]: initialCreatedRoom } : {}));
  const [qrRoom, setQrRoom] = React.useState<{
    roomId: string;
    pin: string;
    mode: RoomMode;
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
  const isOfflineDevSession =
    !hasExplicitUser && !resolvedAuthPort && !hasPublicSupabaseConfig() && isNonProductionRuntime();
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

  const authUserId = hasExplicitUser
    ? explicitUserId
    : isOfflineDevSession
      ? DEV_LOCAL_USER_ID
      : subscribedUserId;

  const effectiveAllowMockFallback =
    allowMockFallback ?? (isOfflineDevSession || isNonProductionRuntime());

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
    const nextTarget = initialPin
      ? `/room?pin=${encodeURIComponent(initialPin)}`
      : currentPath || "/room";
    return `/login?next=${encodeURIComponent(nextTarget)}`;
  }, [currentPath, initialPin]);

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
    async (mode: RoomMode) => {
      if (!permissions.canCreateRoom || isCreating) return;
      setCreateError(null);
      setIsCreating(true);

      const displayName = displayNames[mode]?.trim() || undefined;
      const result = await createRoomAction({
        mode,
        displayName,
        allowMockFallback: effectiveAllowMockFallback,
        forceMock: isOfflineDevSession && !fetchImpl,
        fetchImpl,
      });

      setIsCreating(false);

      if (!result.ok) {
        setCreateError(result.message);
        toast({
          title: "Chưa tạo được room",
          description: result.message,
          variant: "destructive",
        });
        return;
      }

      const created = result.data;
      setCreatedRooms((prev) => ({ ...prev, [mode]: created }));

      if (mode === "solo") {
        toast({
          title: "Đã mở room chụp đơn",
          description:
            created.source === "mock"
              ? `Đang dùng mã mock ${formatRoomPinDisplay(created.pin)} để chọn frame.`
              : `Mã phòng ${formatRoomPinDisplay(created.pin)}. Đang chuyển vào bước chọn frame.`,
          variant: "accent",
        });
        navigateTo(
          buildRoomEnterHref({
            roomId: created.roomId,
            pin: created.pin,
            mode: "solo",
            role: "host",
            displayName: created.displayName,
          }),
        );
        return;
      }

      toast({
        title: `Đã tạo phòng ${getModeLabel(mode).toLowerCase()}`,
        description:
          created.source === "mock"
            ? `Mã phòng mock: ${formatRoomPinDisplay(created.pin)}. Copy mã hoặc mở QR để chia sẻ.`
            : `Mã phòng ${formatRoomPinDisplay(created.pin)} đã sẵn sàng để mời bạn bè.`,
        variant: "accent",
      });
    },
    [
      displayNames,
      effectiveAllowMockFallback,
      fetchImpl,
      isCreating,
      isOfflineDevSession,
      navigateTo,
      permissions.canCreateRoom,
      toast,
    ],
  );

  const handleJoinRoom = React.useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();
      if (!permissions.canJoinRoom || isJoining) return;
      setJoinError(null);
      setIsJoining(true);

      const result = await joinRoomAction(joinCode, {
        allowMockFallback: effectiveAllowMockFallback,
        forceMock: isOfflineDevSession && !fetchImpl,
        fetchImpl,
      });

      setIsJoining(false);

      if (!result.ok) {
        setJoinError(result.message);
        toast({
          title: "Chưa thể vào room",
          description: result.message,
          variant: "destructive",
        });
        return;
      }

      const joined = result.data;
      toast({
        title: "Đã vào room thành công",
        description: joined.pin
          ? `Đang mở room với mã ${formatRoomPinDisplay(joined.pin)}.`
          : "Đang chuyển vào màn chọn frame của room.",
        variant: "accent",
      });
      navigateTo(
        buildRoomEnterHref({
          roomId: joined.roomId,
          pin: joined.pin,
          mode: selectedMode,
          role: "member",
          displayName: displayNames[selectedMode],
        }),
      );
    },
    [
      displayNames,
      effectiveAllowMockFallback,
      fetchImpl,
      isJoining,
      isOfflineDevSession,
      joinCode,
      navigateTo,
      permissions.canJoinRoom,
      selectedMode,
      toast,
    ],
  );

  const showActiveRoomPanel = Boolean(activeRoom && dismissedRoomId !== activeRoom.roomId);
  const qrInviteUrl = qrRoom ? buildRoomInviteUrl(resolvedOrigin, { pin: qrRoom.pin }) : "";

  return (
    <section
      data-slot="archive-lobby-hub"
      className="mx-auto flex w-full max-w-5xl flex-col items-center px-4 py-8 sm:px-6 sm:py-12"
    >
      {/* Active room step header when already entered a room on /room?roomId=... */}
      {showActiveRoomPanel && activeRoom ? (
        <div data-slot="active-room-banner" className="mb-8 flex w-full max-w-2xl flex-col gap-4">
          <StepBar
            currentStep={1}
            backHref="/"
            backLabel="Trang chủ"
            roomCode={
              activeRoom.pin ? formatRoomPinDisplay(activeRoom.pin) : activeRoom.roomId.slice(0, 8)
            }
            onCopyRoomCode={
              activeRoom.pin
                ? () =>
                    void handleCopy(
                      buildRoomInviteUrl(resolvedOrigin, { pin: activeRoom.pin! }),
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
                  <Badge variant="default">{getModeLabel(activeRoom.mode)}</Badge>
                  <Badge variant="outline">Bước 01 - Chọn khung ảnh</Badge>
                </div>
                {activeRoom.displayName ? (
                  <span className="text-sm font-medium text-muted-foreground">
                    Xin chào, {activeRoom.displayName}
                  </span>
                ) : null}
              </div>
              <CardTitle className="pt-1 text-xl">Room đã sẵn sàng chụp</CardTitle>
              <CardDescription>
                Mời bạn bè vào chung room bằng mã phòng hoặc mã QR trước khi chuyển sang bước chụp
                countdown ở lobby.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="rounded-md border border-border bg-secondary px-4 py-2.5 text-secondary-foreground">
                <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                  Mã phòng hiện tại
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
                          mode: activeRoom.mode,
                          displayName: activeRoom.displayName,
                        })
                      }
                    >
                      <QrCode className="size-4" aria-hidden="true" />
                      <span>Mã QR</span>
                    </Button>
                  </>
                ) : null}
                <Button variant="ghost" onClick={() => setDismissedRoomId(activeRoom.roomId)}>
                  Đổi phòng khác
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Main Hero & 3-Tab Room Lobby */}
      <div className="flex w-full max-w-xl flex-col items-center">
        <header data-slot="archive-lobby-header" className="mb-6 text-center sm:mb-8">
          <h1
            data-slot="archive-lobby-title"
            className="font-display text-3xl leading-tight font-bold tracking-tight text-foreground sm:text-4xl"
          >
            Phô tô bút
          </h1>
          <p className="mx-auto mt-2.5 max-w-md text-sm text-muted-foreground sm:text-base">
            Chọn chế độ chụp, tạo room mới lấy mã mời hoặc nhập mã phòng để vào chụp cùng bạn bè.
          </p>
          {isOfflineDevSession || initialPin ? (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              {isOfflineDevSession ? (
                <Badge data-slot="offline-dev-badge" variant="outline">
                  Chế độ mock offline (dev)
                </Badge>
              ) : null}
              {initialPin ? (
                <Badge data-slot="invite-prefill-badge" variant="secondary">
                  Đã điền sẵn mã phòng {formatRoomPinDisplay(initialPin)}
                </Badge>
              ) : null}
            </div>
          ) : null}
        </header>

        <FolderTabs
          value={selectedMode}
          onValueChange={(next) => {
            setSelectedMode(parseRoomMode(next));
            setCreateError(null);
            setJoinError(null);
          }}
          surface="folder"
          className="w-full"
        >
          <FolderTabsList aria-label="Chọn chế độ chụp ảnh">
            {ROOM_MODE_SPECS.map((spec) => (
              <FolderTabsTrigger
                key={spec.id}
                value={spec.id}
                icon={renderModeIcon(spec.id)}
                data-slot={`room-tab-${spec.id}`}
              >
                {spec.label}
              </FolderTabsTrigger>
            ))}
          </FolderTabsList>

          {ROOM_MODE_SPECS.map((spec) => {
            const createdRoom = createdRooms[spec.id];
            const inviteUrl = createdRoom
              ? buildRoomInviteUrl(resolvedOrigin, { pin: createdRoom.pin })
              : "";

            return (
              <FolderTabsContent
                key={spec.id}
                value={spec.id}
                data-slot={`room-panel-${spec.id}`}
                className="space-y-6"
              >
                {/* Mode description & caption */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                      {spec.label}
                    </h2>
                    <Badge variant="outline">Tối đa {spec.maxParticipants} người</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{spec.subtitle}</p>
                  {spec.id === "group" && spec.caption ? (
                    <p
                      data-slot="group-capacity-note"
                      className="inline-flex items-center rounded-md border border-border bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground"
                    >
                      {spec.caption}
                    </p>
                  ) : null}
                </div>

                {/* Primary create room area gated by can({ action: "create-room", userId }) */}
                <div data-slot={`create-room-section-${spec.id}`} className="space-y-4">
                  {permissions.canCreateRoom ? (
                    spec.id === "solo" ? (
                      <div className="flex flex-col gap-3">
                        <Button
                          type="button"
                          variant="default"
                          size="lg"
                          data-slot="solo-enter-button"
                          disabled={isCreating}
                          onClick={() => void handleCreateRoom("solo")}
                          className="w-full justify-center"
                        >
                          {isCreating ? (
                            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                          ) : (
                            <Camera className="size-4" aria-hidden="true" />
                          )}
                          <span>
                            {isCreating ? "Đang chuẩn bị room..." : spec.primaryActionLabel}
                          </span>
                        </Button>
                      </div>
                    ) : (
                      <form
                        onSubmit={(event) => {
                          event.preventDefault();
                          void handleCreateRoom(spec.id);
                        }}
                        className="flex flex-col gap-3 sm:flex-row sm:items-end"
                      >
                        <div className="flex-1 space-y-1.5">
                          <label
                            htmlFor={`room-name-${spec.id}`}
                            className="block text-sm font-medium text-foreground"
                          >
                            Nhập tên
                          </label>
                          <Input
                            id={`room-name-${spec.id}`}
                            name="displayName"
                            placeholder="Nhập tên của bạn (tuỳ chọn)"
                            autoComplete="nickname"
                            maxLength={40}
                            value={displayNames[spec.id]}
                            onChange={(event) =>
                              setDisplayNames((prev) => ({
                                ...prev,
                                [spec.id]: event.target.value,
                              }))
                            }
                          />
                        </div>
                        <Button
                          type="submit"
                          variant="default"
                          size="lg"
                          data-slot={`create-room-button-${spec.id}`}
                          disabled={isCreating}
                          className="w-full sm:w-auto sm:min-w-36"
                        >
                          {isCreating ? (
                            <>
                              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                              <span>Đang tạo...</span>
                            </>
                          ) : (
                            <span>{spec.primaryActionLabel}</span>
                          )}
                        </Button>
                      </form>
                    )
                  ) : (
                    <div
                      data-slot="create-room-auth-gate"
                      className="flex flex-col gap-3 rounded-lg border border-border bg-secondary p-4 text-secondary-foreground sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-foreground">
                          Đăng nhập để mở room chụp ảnh
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Tài khoản giúp lưu mã phòng, chia sẻ link mời và lưu strip vào thư viện.
                        </p>
                      </div>
                      <Button asChild variant="default" size="default" className="w-full sm:w-auto">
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

                  {/* Created room slip with Room Code + Copy + QR Dialog + Enter */}
                  {createdRoom && spec.id !== "solo" ? (
                    <Card
                      data-slot={`created-room-card-${spec.id}`}
                      className="border-border bg-background"
                    >
                      <CardHeader className="pb-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <CardTitle className="text-base">Mã phòng của bạn</CardTitle>
                          <Badge variant={createdRoom.source === "mock" ? "outline" : "secondary"}>
                            {createdRoom.source === "mock" ? "Mock offline" : "Room đang mở"}
                          </Badge>
                        </div>
                        <CardDescription>
                          {createdRoom.displayName
                            ? `Host: ${createdRoom.displayName} - Gửi mã hoặc QR cho bạn bè.`
                            : "Gửi mã phòng hoặc mã QR này để bạn bè vào chung booth."}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-3 pb-4">
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-secondary px-4 py-3">
                          <code
                            data-slot="created-room-pin"
                            className="font-mono text-2xl font-bold tracking-widest text-foreground"
                          >
                            {formatRoomPinDisplay(createdRoom.pin)}
                          </code>
                          <div className="flex flex-wrap items-center gap-2">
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

                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                          <span className="truncate font-mono">{inviteUrl}</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              void handleCopy(
                                inviteUrl,
                                `link-${createdRoom.pin}`,
                                "Đã sao chép link mời",
                                "Gửi link này để bạn bè vào thẳng room.",
                              )
                            }
                          >
                            <Link2 className="size-3.5" aria-hidden="true" />
                            <span>Copy link</span>
                          </Button>
                        </div>
                      </CardContent>
                      <CardFooter className="pt-0">
                        <Button
                          type="button"
                          variant="default"
                          data-slot="enter-created-room-button"
                          className="w-full"
                          onClick={() =>
                            navigateTo(
                              buildRoomEnterHref({
                                roomId: createdRoom.roomId,
                                pin: createdRoom.pin,
                                mode: createdRoom.mode,
                                role: "host",
                                displayName: createdRoom.displayName,
                              }),
                            )
                          }
                        >
                          <span>Vào phòng chọn khung ảnh</span>
                          <ArrowRight className="size-4" aria-hidden="true" />
                        </Button>
                      </CardFooter>
                    </Card>
                  ) : null}
                </div>

                {/* Section divider */}
                <div className="relative flex items-center py-1">
                  <div className="flex-1 border-t border-border" />
                  <span className="px-3 text-xs font-medium tracking-wide text-muted-foreground">
                    hoặc vào phòng có sẵn
                  </span>
                  <div className="flex-1 border-t border-border" />
                </div>

                {/* Join existing room section gated by can({ action: "join-room", ... }) */}
                <div data-slot={`join-room-section-${spec.id}`} className="space-y-2">
                  {permissions.canJoinRoom ? (
                    <form
                      onSubmit={(event) => void handleJoinRoom(event)}
                      className="flex flex-col gap-3 sm:flex-row sm:items-end"
                    >
                      <div className="flex-1 space-y-1.5">
                        <label
                          htmlFor={`join-room-code-${spec.id}`}
                          className="block text-sm font-medium text-foreground"
                        >
                          Mã phòng
                        </label>
                        <Input
                          id={`join-room-code-${spec.id}`}
                          name="roomCode"
                          inputMode="text"
                          autoComplete="off"
                          placeholder="Nhập mã 6 số (VD: 482910) hoặc dán link mời"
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
                        size="default"
                        data-slot={`join-room-button-${spec.id}`}
                        disabled={isJoining}
                        className="w-full sm:w-auto sm:min-w-28"
                      >
                        {isJoining ? (
                          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <span>Vào</span>
                        )}
                      </Button>
                    </form>
                  ) : (
                    <div
                      data-slot="join-room-permission-gate"
                      className="flex flex-col gap-2 rounded-lg border border-border bg-secondary px-4 py-3 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-center gap-2">
                        <Lock className="size-4 shrink-0 text-foreground" aria-hidden="true" />
                        <span>
                          {!authUserId
                            ? "Đăng nhập để nhập mã phòng và tham gia cùng bạn bè."
                            : isUserKicked
                              ? "Tài khoản hiện không có quyền vào lại room này."
                              : "Room đang khóa nên tạm thời không nhận thêm thành viên."}
                        </span>
                      </div>
                      {!authUserId ? (
                        <Button asChild variant="outline" size="sm" className="shrink-0">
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
                </div>
              </FolderTabsContent>
            );
          })}
        </FolderTabs>
      </div>

      {/* Invite QR & Link Dialog */}
      <Dialog open={Boolean(qrRoom)} onOpenChange={(open) => !open && setQrRoom(null)}>
        <DialogContent data-slot="room-qr-dialog" className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Mời bạn vào room</DialogTitle>
            <DialogDescription>
              Quét mã QR bằng camera điện thoại hoặc sao chép link mời để vào thẳng phòng chụp.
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
                  Mã phòng ({getModeLabel(qrRoom.mode)})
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
  const modeParam = parseRoomMode(searchParams.get("mode"), props.defaultMode ?? "solo");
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
      defaultMode={modeParam}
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
      className="mx-auto flex w-full max-w-xl animate-pulse flex-col items-center gap-6 px-4 py-8 sm:py-12"
    >
      <div className="h-10 w-48 rounded-md bg-muted" />
      <div className="w-full space-y-3">
        <div className="grid grid-cols-3 gap-2 rounded-lg border border-border bg-secondary p-1">
          <div className="h-11 rounded-md bg-muted" />
          <div className="h-11 rounded-md bg-muted" />
          <div className="h-11 rounded-md bg-muted" />
        </div>
        <div className="h-72 w-full rounded-lg border border-border bg-card" />
      </div>
    </div>
  );
}

export type ArchiveLobbyHubProps = Omit<
  ArchiveLobbyHubViewProps,
  "initialPin" | "activeRoom" | "onNavigate"
>;

/**
 * Top-level 3-tab room lobby wrapped in Suspense for Next.js App Router.
 */
export function ArchiveLobbyHub(props: ArchiveLobbyHubProps) {
  return (
    <React.Suspense fallback={<ArchiveLobbyHubSkeleton />}>
      <ArchiveLobbyHubConnected {...props} />
    </React.Suspense>
  );
}
