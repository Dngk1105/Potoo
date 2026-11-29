"use client";

import * as React from "react";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Circle,
  Crown,
  LogIn,
  LogOut,
  Radio,
  RefreshCw,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { createMockMediaSource, createMockRealtime } from "@/core/adapters";
import { can } from "@/core/auth";
import type {
  ParticipantRole,
  RoomBus,
  RoomEvent,
  RoomEventName,
  RoomEventSender,
  RoomParticipant,
  RoomPort,
  Unsubscribe,
} from "@/core/contracts";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  useToast,
} from "@/core/ui";
import {
  getDevRoomHostIdentity,
  setDevRoomHostIdentity,
  subscribeDevRoomHost,
} from "../_lib/room-sandbox-store";

interface EventLogEntry {
  id: string;
  timestamp: string;
  direction: "sent" | "received";
  type: RoomEventName;
  sender: RoomEventSender;
  detail: string;
}

interface ActiveCountdown {
  sessionId: string;
  requestId: string;
  round: number;
  delayMs: number;
  endsAt: number;
  remainingMs: number;
}

interface RealtimeSession {
  roomId: string;
  identity: string;
  room: RoomPort;
  bus: RoomBus;
  unsubscribers: Unsubscribe[];
}

const DEFAULT_ROOM_ID = "demo-room";
const DEFAULT_DELAY_MS = 3000;
const MAX_EVENT_LOG_ENTRIES = 50;

function formatClock(date = new Date()): string {
  return date.toTimeString().slice(0, 8);
}

function summarizePayload(event: RoomEvent): string {
  switch (event.type) {
    case "READY":
      return `ready=${String(event.payload.ready)}`;
    case "START_SHOT":
      return `round=${event.payload.round}, delayMs=${event.payload.delayMs}, session=${event.payload.sessionId}`;
    case "SHOT_UPLOADED":
      return `round=${event.payload.round}`;
    case "ROOM_CHANGED":
      return "room state updated";
  }
}

function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function RoomSandbox() {
  const { toast } = useToast();

  // Form controls before joining a room.
  const [roomIdInput, setRoomIdInput] = React.useState(DEFAULT_ROOM_ID);
  const [identityInput, setIdentityInput] = React.useState("host-1");
  const [selectedRole, setSelectedRole] = React.useState<ParticipantRole>("host");
  const [delayMs, setDelayMs] = React.useState<number>(DEFAULT_DELAY_MS);

  // Live room session state driven by createMockRealtime.
  const sessionRef = React.useRef<RealtimeSession | null>(null);
  const [joinedRoomId, setJoinedRoomId] = React.useState<string | null>(null);
  const [activeIdentity, setActiveIdentity] = React.useState<string | null>(null);
  const [participants, setParticipants] = React.useState<readonly RoomParticipant[]>([]);
  const [hostIdentity, setHostIdentity] = React.useState<string | null>(null);
  const [readyByIdentity, setReadyByIdentity] = React.useState<Record<string, boolean>>({});
  const [localReady, setLocalReady] = React.useState(false);
  const [roundCounter, setRoundCounter] = React.useState(1);
  const [eventLog, setEventLog] = React.useState<EventLogEntry[]>([]);
  const [countdown, setCountdown] = React.useState<ActiveCountdown | null>(null);
  const [lastCapturedRound, setLastCapturedRound] = React.useState<number | null>(null);

  // Mock camera state driven by createMockMediaSource.
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = React.useState(false);
  const [cameraLoading, setCameraLoading] = React.useState(false);
  const [cameraError, setCameraError] = React.useState<string | null>(null);

  const isJoined = joinedRoomId !== null && activeIdentity !== null;
  const activeRole: ParticipantRole =
    isJoined && activeIdentity === hostIdentity ? "host" : "member";

  // Gate host commands through core/auth can() in parallel with adapter enforcement.
  const canManageRoom = can({
    action: "manage-room",
    userId: isJoined ? activeIdentity : null,
    hostId: hostIdentity,
  });

  const appendLog = React.useCallback(
    (direction: "sent" | "received", event: RoomEvent, sender: RoomEventSender) => {
      const entry: EventLogEntry = {
        id: createId("log"),
        timestamp: formatClock(),
        direction,
        type: event.type,
        sender,
        detail: summarizePayload(event),
      };
      setEventLog((previous) => [entry, ...previous].slice(0, MAX_EVENT_LOG_ENTRIES));
    },
    [],
  );

  const startCountdown = React.useCallback(
    (payload: { sessionId: string; requestId: string; round: number; delayMs: number }) => {
      const safeDelay = Math.max(500, payload.delayMs);
      setLastCapturedRound(null);
      setRoundCounter((current) => Math.max(current, payload.round));
      setCountdown({
        ...payload,
        delayMs: safeDelay,
        endsAt: Date.now() + safeDelay,
        remainingMs: safeDelay,
      });
    },
    [],
  );

  const stopCamera = React.useCallback(() => {
    const stream = streamRef.current;
    streamRef.current = null;
    if (stream) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const leaveRoomInternal = React.useCallback(async () => {
    const current = sessionRef.current;
    sessionRef.current = null;
    if (!current) {
      return;
    }
    for (const unsubscribe of current.unsubscribers) {
      unsubscribe();
    }
    try {
      await current.room.leave();
    } catch {
      // Ignore cleanup errors when leaving mock realtime.
    }
    setJoinedRoomId(null);
    setActiveIdentity(null);
    setParticipants([]);
    setHostIdentity(null);
    setReadyByIdentity({});
    setLocalReady(false);
    setCountdown(null);
  }, []);

  // Release camera tracks and BroadcastChannel connections when leaving the route.
  React.useEffect(() => {
    return () => {
      stopCamera();
      void leaveRoomInternal();
    };
  }, [leaveRoomInternal, stopCamera]);

  // Attach active MediaStream whenever the video element mounts or camera toggles on.
  React.useEffect(() => {
    const element = videoRef.current;
    if (!element) return;
    element.srcObject = cameraActive ? streamRef.current : null;
  }, [cameraActive]);

  // Drive synchronized countdown and emit SHOT_UPLOADED once the round finishes.
  React.useEffect(() => {
    if (!countdown) return;

    const timer = window.setInterval(() => {
      const remaining = Math.max(0, countdown.endsAt - Date.now());
      if (remaining > 0) {
        setCountdown((current) =>
          current && current.requestId === countdown.requestId
            ? { ...current, remainingMs: remaining }
            : current,
        );
        return;
      }

      window.clearInterval(timer);
      setCountdown(null);
      setLastCapturedRound(countdown.round);
      setRoundCounter(countdown.round + 1);

      const active = sessionRef.current;
      if (active) {
        const uploadedEvent: RoomEvent = {
          type: "SHOT_UPLOADED",
          payload: { round: countdown.round },
        };
        const currentRole: ParticipantRole =
          getDevRoomHostIdentity(active.roomId) === active.identity ? "host" : "member";
        void active.bus
          .send(uploadedEvent)
          .then(() => {
            appendLog("sent", uploadedEvent, { identity: active.identity, role: currentRole });
          })
          .catch(() => {
            // Room may have been left right as countdown finished.
          });
      }
    }, 100);

    return () => window.clearInterval(timer);
  }, [appendLog, countdown]);

  const handleToggleCamera = React.useCallback(async () => {
    if (cameraActive) {
      stopCamera();
      return;
    }

    setCameraLoading(true);
    setCameraError(null);
    try {
      const mediaSource = createMockMediaSource();
      const stream = await mediaSource.getStream({
        video: { width: 640, height: 360, frameRate: 24 },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraActive(true);

      const [videoTrack] = stream.getVideoTracks();
      if (videoTrack && sessionRef.current) {
        await sessionRef.current.room.publishTrack(videoTrack);
      }
      toast({
        title: "Đã bật cam giả",
        description: "Đang phát nguồn video mock từ /mock/booth.mp4 qua MediaSource.",
        variant: "accent",
      });
    } catch (error) {
      stopCamera();
      const message = error instanceof Error ? error.message : "Không thể khởi chạy nguồn cam giả.";
      setCameraError(message);
      toast({
        title: "Không bật được cam giả",
        description: message,
        variant: "destructive",
      });
    } finally {
      setCameraLoading(false);
    }
  }, [cameraActive, stopCamera, toast]);

  const handleJoinRoom = React.useCallback(async () => {
    const trimmedRoom = roomIdInput.trim();
    const trimmedIdentity = identityInput.trim();
    if (!trimmedRoom || !trimmedIdentity) {
      toast({
        title: "Thiếu thông tin phòng",
        description: "Nhập cả roomId và identity trước khi Join Room.",
        variant: "destructive",
      });
      return;
    }

    await leaveRoomInternal();

    // Update shared mock room host registry before joining so every tab resolves the same host.
    if (selectedRole === "host") {
      setDevRoomHostIdentity(trimmedRoom, trimmedIdentity);
    } else if (getDevRoomHostIdentity(trimmedRoom) === trimmedIdentity) {
      setDevRoomHostIdentity(trimmedRoom, null);
    }

    const { room, bus } = createMockRealtime({
      identity: trimmedIdentity,
      getHostIdentity: getDevRoomHostIdentity,
      onRoomStateChanged: subscribeDevRoomHost,
    });

    const syncRoomSnapshot = () => {
      setParticipants(room.participants());
      setHostIdentity(getDevRoomHostIdentity(trimmedRoom));
    };

    const unsubscribers: Unsubscribe[] = [
      room.onParticipantsChanged(syncRoomSnapshot),
      bus.on("READY", (payload, sender) => {
        setReadyByIdentity((previous) => ({ ...previous, [sender.identity]: payload.ready }));
        appendLog("received", { type: "READY", payload }, sender);
      }),
      bus.on("START_SHOT", (payload, sender) => {
        appendLog("received", { type: "START_SHOT", payload }, sender);
        startCountdown(payload);
        toast({
          title: `Nhận START_SHOT (round ${payload.round})`,
          description: `Từ host ${sender.identity} · countdown ${Math.round(payload.delayMs / 1000)}s.`,
          variant: "accent",
        });
      }),
      bus.on("SHOT_UPLOADED", (payload, sender) => {
        appendLog("received", { type: "SHOT_UPLOADED", payload }, sender);
      }),
      bus.on("ROOM_CHANGED", (_payload, sender) => {
        syncRoomSnapshot();
        appendLog("received", { type: "ROOM_CHANGED" }, sender);
      }),
    ];

    try {
      await room.join({ roomId: trimmedRoom });
      sessionRef.current = {
        roomId: trimmedRoom,
        identity: trimmedIdentity,
        room,
        bus,
        unsubscribers,
      };
      setJoinedRoomId(trimmedRoom);
      setActiveIdentity(trimmedIdentity);
      setLocalReady(false);
      setReadyByIdentity({ [trimmedIdentity]: false });
      syncRoomSnapshot();

      const activeTrack = streamRef.current?.getVideoTracks()[0];
      if (activeTrack && activeTrack.readyState === "live") {
        await room.publishTrack(activeTrack);
      }

      toast({
        title: `Đã vào room ${trimmedRoom}`,
        description: `Identity: ${trimmedIdentity} (${selectedRole}).`,
        variant: "accent",
      });
    } catch (error) {
      for (const unsubscribe of unsubscribers) {
        unsubscribe();
      }
      const message = error instanceof Error ? error.message : "Không thể kết nối mock realtime.";
      toast({
        title: "Join Room thất bại",
        description: message,
        variant: "destructive",
      });
    }
  }, [
    appendLog,
    identityInput,
    leaveRoomInternal,
    roomIdInput,
    selectedRole,
    startCountdown,
    toast,
  ]);

  const handleLeaveRoom = React.useCallback(async () => {
    const leftRoom = joinedRoomId;
    await leaveRoomInternal();
    toast({
      title: "Đã rời room",
      description: leftRoom ? `Ngắt kết nối BroadcastChannel của ${leftRoom}.` : undefined,
    });
  }, [joinedRoomId, leaveRoomInternal, toast]);

  const handleToggleReady = React.useCallback(async () => {
    const active = sessionRef.current;
    if (!active) return;

    const nextReady = !localReady;
    const event: RoomEvent = { type: "READY", payload: { ready: nextReady } };
    try {
      await active.bus.send(event);
      setLocalReady(nextReady);
      setReadyByIdentity((previous) => ({ ...previous, [active.identity]: nextReady }));
      appendLog("sent", event, { identity: active.identity, role: activeRole });
    } catch (error) {
      toast({
        title: "Gửi READY thất bại",
        description: error instanceof Error ? error.message : undefined,
        variant: "destructive",
      });
    }
  }, [activeRole, appendLog, localReady, toast]);

  const handleStartShot = React.useCallback(async () => {
    const active = sessionRef.current;
    if (!active || !canManageRoom) return;

    const payload = {
      sessionId: `session-${active.roomId}`,
      requestId: createId("req"),
      round: roundCounter,
      delayMs,
    };
    const event: RoomEvent = { type: "START_SHOT", payload };

    try {
      await active.bus.send(event);
      appendLog("sent", event, { identity: active.identity, role: activeRole });
      startCountdown(payload);
      toast({
        title: `Đã gửi START_SHOT (round ${payload.round})`,
        description: `Đồng bộ countdown ${Math.round(delayMs / 1000)}s tới toàn bộ tab trong room.`,
        variant: "accent",
      });
    } catch (error) {
      toast({
        title: "Không thể gửi START_SHOT",
        description: error instanceof Error ? error.message : "Chỉ host mới được gửi START_SHOT.",
        variant: "destructive",
      });
    }
  }, [activeRole, appendLog, canManageRoom, delayMs, roundCounter, startCountdown, toast]);

  const handleSendManualUploaded = React.useCallback(async () => {
    const active = sessionRef.current;
    if (!active) return;

    const event: RoomEvent = {
      type: "SHOT_UPLOADED",
      payload: { round: Math.max(1, lastCapturedRound ?? roundCounter) },
    };
    try {
      await active.bus.send(event);
      appendLog("sent", event, { identity: active.identity, role: activeRole });
    } catch (error) {
      toast({
        title: "Gửi SHOT_UPLOADED thất bại",
        description: error instanceof Error ? error.message : undefined,
        variant: "destructive",
      });
    }
  }, [activeRole, appendLog, lastCapturedRound, roundCounter, toast]);

  const handleSendRoomChanged = React.useCallback(async () => {
    const active = sessionRef.current;
    if (!active || !canManageRoom) return;

    const event: RoomEvent = { type: "ROOM_CHANGED" };
    try {
      await active.bus.send(event);
      appendLog("sent", event, { identity: active.identity, role: activeRole });
    } catch (error) {
      toast({
        title: "Gửi ROOM_CHANGED thất bại",
        description: error instanceof Error ? error.message : undefined,
        variant: "destructive",
      });
    }
  }, [activeRole, appendLog, canManageRoom, toast]);

  const applyPresetIdentity = React.useCallback((role: ParticipantRole) => {
    setSelectedRole(role);
    if (role === "host") {
      setIdentityInput("host-1");
    } else {
      setIdentityInput(createId("member"));
    }
  }, []);

  const countdownSeconds = countdown ? Math.ceil(countdown.remainingMs / 1000) : null;

  return (
    <main data-slot="dev-room-sandbox" className="flex flex-col gap-6">
      <section className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="accent">K6-01 · BroadcastChannel</Badge>
          <Badge variant="outline">createMockRealtime + createMockMediaSource</Badge>
          {isJoined ? (
            <Badge variant="default">
              Đang kết nối: {joinedRoomId} ({activeRole})
            </Badge>
          ) : (
            <Badge variant="secondary">Chưa vào room</Badge>
          )}
        </div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Room &amp; Mock Realtime Sandbox
        </h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Mở 2 tab trình duyệt vào cùng <code className="font-mono">/dev/room</code> (Tab 1 chọn{" "}
          <code className="font-mono">host</code>, Tab 2 chọn{" "}
          <code className="font-mono">member</code>) để kiểm tra đồng bộ{" "}
          <code className="font-mono">participants()</code>,{" "}
          <code className="font-mono">READY</code>, <code className="font-mono">START_SHOT</code>,
          countdown và <code className="font-mono">SHOT_UPLOADED</code> qua{" "}
          <code className="font-mono">RoomBus</code>.
        </p>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-6 lg:col-span-5">
          <Card variant="elevated">
            <CardHeader>
              <CardTitle>Kết nối RoomPort</CardTitle>
              <CardDescription>
                Cấu hình <code className="font-mono">roomId</code>,{" "}
                <code className="font-mono">identity</code> và role để tạo phiên{" "}
                <code className="font-mono">createMockRealtime</code>.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="dev-room-id" className="text-sm font-medium text-foreground">
                  Room ID
                </label>
                <Input
                  id="dev-room-id"
                  value={roomIdInput}
                  onChange={(event) => setRoomIdInput(event.target.value)}
                  disabled={isJoined}
                  placeholder="demo-room"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="dev-room-identity"
                    className="text-sm font-medium text-foreground"
                  >
                    Identity
                  </label>
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={isJoined}
                      onClick={() => applyPresetIdentity("host")}
                    >
                      Mẫu Host
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={isJoined}
                      onClick={() => applyPresetIdentity("member")}
                    >
                      Mẫu Member
                    </Button>
                  </div>
                </div>
                <Input
                  id="dev-room-identity"
                  value={identityInput}
                  onChange={(event) => setIdentityInput(event.target.value)}
                  disabled={isJoined}
                  placeholder="host-1 hoặc member-2"
                />
              </div>

              <div className="space-y-1.5">
                <span className="text-sm font-medium text-foreground">Vai trò (Role)</span>
                <div className="grid grid-cols-2 gap-2" role="group" aria-label="Chọn role">
                  <Button
                    variant={selectedRole === "host" ? "default" : "outline"}
                    disabled={isJoined}
                    data-slot="room-role-host"
                    onClick={() => setSelectedRole("host")}
                  >
                    <Crown className="size-4" aria-hidden="true" />
                    host
                  </Button>
                  <Button
                    variant={selectedRole === "member" ? "default" : "outline"}
                    disabled={isJoined}
                    data-slot="room-role-member"
                    onClick={() => setSelectedRole("member")}
                  >
                    <Users className="size-4" aria-hidden="true" />
                    member
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                {!isJoined ? (
                  <Button
                    variant="pill"
                    className="w-full"
                    data-slot="room-join-button"
                    onClick={() => void handleJoinRoom()}
                  >
                    <LogIn className="size-4" aria-hidden="true" />
                    Join Room
                  </Button>
                ) : (
                  <Button
                    variant="destructive"
                    className="w-full"
                    data-slot="room-leave-button"
                    onClick={() => void handleLeaveRoom()}
                  >
                    <LogOut className="size-4" aria-hidden="true" />
                    Leave Room
                  </Button>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2 text-xs">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <Shield className="size-3.5 text-primary" aria-hidden="true" />
                  <code className="font-mono">can(&quot;manage-room&quot;)</code>
                </span>
                <Badge variant={canManageRoom ? "accent" : "outline"}>
                  {canManageRoom ? "true (host)" : "false"}
                </Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle>Participants ({participants.length})</CardTitle>
                  <CardDescription>
                    Snapshot trực tiếp từ <code className="font-mono">room.participants()</code>.
                  </CardDescription>
                </div>
                <Badge variant="outline">Host: {hostIdentity ?? "chưa có"}</Badge>
              </div>
            </CardHeader>
            <CardContent>
              {participants.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
                  Chưa có participant nào. Bấm <strong>Join Room</strong> để tham gia.
                </p>
              ) : (
                <ul className="space-y-2" data-slot="room-participants-list">
                  {participants.map((participant) => {
                    const isSelf = participant.identity === activeIdentity;
                    const isReady = Boolean(readyByIdentity[participant.identity]);
                    return (
                      <li
                        key={participant.identity}
                        className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="truncate text-sm font-medium text-foreground">
                            {participant.identity}
                          </span>
                          {isSelf ? <Badge variant="outline">Bạn</Badge> : null}
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <Badge
                            variant={
                              participant.attributes.role === "host" ? "default" : "secondary"
                            }
                          >
                            {participant.attributes.role}
                          </Badge>
                          <Badge variant={isReady ? "accent" : "outline"}>
                            {isReady ? (
                              <>
                                <CheckCircle2 className="size-3" aria-hidden="true" />
                                READY
                              </>
                            ) : (
                              <>
                                <Circle className="size-3" aria-hidden="true" />
                                Chờ
                              </>
                            )}
                          </Badge>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-6 lg:col-span-7">
          <Card variant="photoFrame">
            <CardHeader className="px-3 pt-3 pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Camera Preview (MediaSource)</CardTitle>
                  <CardDescription>
                    Nguồn video giả từ <code className="font-mono">createMockMediaSource()</code>.
                  </CardDescription>
                </div>
                <Button
                  size="sm"
                  variant={cameraActive ? "destructive" : "secondary"}
                  disabled={cameraLoading}
                  data-slot="room-camera-toggle"
                  onClick={() => void handleToggleCamera()}
                >
                  {cameraActive ? (
                    <>
                      <CameraOff className="size-4" aria-hidden="true" />
                      Tắt cam giả
                    </>
                  ) : (
                    <>
                      <Camera className="size-4" aria-hidden="true" />
                      {cameraLoading ? "Đang bật cam..." : "Bật cam giả"}
                    </>
                  )}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="px-3 pb-3">
              <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-lg border border-border bg-muted">
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className={cameraActive ? "h-full w-full object-cover" : "hidden"}
                />
                {!cameraActive ? (
                  <div className="flex flex-col items-center gap-2 p-6 text-center text-muted-foreground">
                    <Camera className="size-8 opacity-60" aria-hidden="true" />
                    <p className="text-sm font-medium text-foreground">Cam giả đang tắt</p>
                    <p className="max-w-sm text-xs">
                      Bấm <strong>Bật cam giả</strong> để lấy{" "}
                      <code className="font-mono">MediaStream</code> từ{" "}
                      <code className="font-mono">/mock/booth.mp4</code>.
                    </p>
                  </div>
                ) : null}

                {countdownSeconds !== null ? (
                  <div
                    role="status"
                    aria-live="assertive"
                    data-slot="room-countdown-overlay"
                    className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-foreground/60 text-background backdrop-blur-xs"
                  >
                    <span className="text-xs font-semibold tracking-wider uppercase">
                      Round {countdown?.round}
                    </span>
                    <span className="font-display text-6xl font-bold tabular-nums">
                      {countdownSeconds}
                    </span>
                  </div>
                ) : null}

                {lastCapturedRound !== null && countdownSeconds === null ? (
                  <div className="absolute right-3 bottom-3">
                    <Badge variant="accent">
                      <Sparkles className="size-3" aria-hidden="true" />
                      Đã chụp &amp; gửi SHOT_UPLOADED (round {lastCapturedRound})
                    </Badge>
                  </div>
                ) : null}
              </div>

              {cameraError ? (
                <p role="alert" className="mt-2 text-xs text-destructive">
                  {cameraError}
                </p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Điều khiển RoomBus</CardTitle>
              <CardDescription>
                Gửi các event <code className="font-mono">READY</code>,{" "}
                <code className="font-mono">START_SHOT</code>,{" "}
                <code className="font-mono">SHOT_UPLOADED</code> và{" "}
                <code className="font-mono">ROOM_CHANGED</code> tới các tab cùng room.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <Button
                  variant={localReady ? "default" : "secondary"}
                  disabled={!isJoined}
                  data-slot="room-ready-button"
                  onClick={() => void handleToggleReady()}
                >
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                  {localReady ? "Đã READY (bấm để hủy)" : "READY"}
                </Button>

                <Button
                  variant="pill"
                  disabled={!isJoined || !canManageRoom || countdown !== null}
                  data-slot="room-start-shot-button"
                  iconBadge={<Camera className="size-4" />}
                  onClick={() => void handleStartShot()}
                >
                  Start Shot (Round {roundCounter})
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  disabled={!isJoined}
                  data-slot="room-shot-uploaded-button"
                  onClick={() => void handleSendManualUploaded()}
                >
                  <Upload className="size-4" aria-hidden="true" />
                  SHOT_UPLOADED
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  disabled={!isJoined || !canManageRoom}
                  data-slot="room-changed-button"
                  onClick={() => void handleSendRoomChanged()}
                >
                  <RefreshCw className="size-4" aria-hidden="true" />
                  ROOM_CHANGED
                </Button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/50 px-3 py-2 text-xs">
                <span className="text-muted-foreground">
                  Thời gian countdown cho <code className="font-mono">START_SHOT</code>:
                </span>
                <div className="flex items-center gap-1.5">
                  {[2000, 3000, 5000].map((option) => (
                    <Button
                      key={option}
                      size="sm"
                      variant={delayMs === option ? "default" : "outline"}
                      onClick={() => setDelayMs(option)}
                    >
                      {option / 1000}s
                    </Button>
                  ))}
                </div>
              </div>

              {isJoined && !canManageRoom ? (
                <p className="text-xs text-muted-foreground">
                  Nút <strong>Start Shot</strong> bị khóa vì{" "}
                  <code className="font-mono">can(&quot;manage-room&quot;)</code> trả về{" "}
                  <code className="font-mono">false</code> cho role{" "}
                  <code className="font-mono">member</code>.
                </p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Radio className="size-4 text-primary" aria-hidden="true" />
                    Log sự kiện RoomBus ({eventLog.length})
                  </CardTitle>
                  <CardDescription>
                    Hiển thị thời gian thực các event gửi đi và nhận từ tab khác.
                  </CardDescription>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={eventLog.length === 0}
                  onClick={() => setEventLog([])}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                  Xóa log
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {eventLog.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
                  Chưa có sự kiện nào. Join Room và bấm <strong>READY</strong> hoặc{" "}
                  <strong>Start Shot</strong> để xem log.
                </p>
              ) : (
                <ul data-slot="room-event-log" className="max-h-72 space-y-2 overflow-y-auto pr-1">
                  {eventLog.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-muted-foreground">{entry.timestamp}</span>
                        <Badge variant={entry.direction === "received" ? "accent" : "secondary"}>
                          {entry.direction === "received" ? "Nhận vào" : "Gửi đi"}
                        </Badge>
                        <Badge variant="default">{entry.type}</Badge>
                        <span className="font-medium text-foreground">
                          {entry.sender.identity} ({entry.sender.role})
                        </span>
                      </div>
                      <code className="font-mono text-muted-foreground">{entry.detail}</code>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}
