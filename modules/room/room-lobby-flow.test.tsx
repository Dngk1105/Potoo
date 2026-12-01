import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, test, vi } from "vitest";
import { createMockRealtime } from "@/core/adapters";
import { can } from "@/core/auth";
import type { RoomParticipant } from "@/core/contracts";
import { ToastProvider } from "@/core/ui";
import {
  BOOTH_EFFECTS,
  BoothCaptureStep,
  LobbyFrameStep,
  ROOM_FLOW_STEPS,
  ROOM_FRAME_PRESETS,
  RoomLobbyFlow,
  StripResultStep,
  canEnterResultStep,
  canKickTargetParticipant,
  getMockRoomHostIdentity,
  getMockRoomMetadata,
  getNextRoomStep,
  getPreviousRoomStep,
  getRoomFramePreset,
  isEffectSelectable,
  kickMockRoomParticipant,
  resetMockRoomStore,
  resolveCameraErrorReason,
  resolveRoomPermissions,
  setMockRoomHostIdentity,
  setMockRoomLocked,
  subscribeMockRoomMetadata,
  type CapturedShot,
} from "./index";

const activePeers: ReturnType<typeof createMockRealtime>[] = [];

const SAMPLE_PARTICIPANTS: readonly RoomParticipant[] = [
  { identity: "host-quan", attributes: { role: "host" } },
  { identity: "member-linh", attributes: { role: "member" } },
];

const SAMPLE_SHOTS: readonly CapturedShot[] = [
  {
    id: "shot-1",
    round: 1,
    slotIndex: 0,
    capturedAt: "12:00:01",
    effectId: "original",
    dataUrl: null,
    participantCount: 2,
  },
  {
    id: "shot-2",
    round: 2,
    slotIndex: 1,
    capturedAt: "12:00:05",
    effectId: "original",
    dataUrl: null,
    participantCount: 2,
  },
  {
    id: "shot-3",
    round: 3,
    slotIndex: 2,
    capturedAt: "12:00:09",
    effectId: "bw",
    dataUrl: null,
    participantCount: 2,
  },
  {
    id: "shot-4",
    round: 4,
    slotIndex: 3,
    capturedAt: "12:00:13",
    effectId: "merge",
    dataUrl: null,
    participantCount: 2,
  },
];

afterEach(async () => {
  vi.clearAllMocks();
  resetMockRoomStore();
  await Promise.all(activePeers.splice(0).map(({ room }) => room.leave()));
});

describe("3-step room flow helpers and state transitions", () => {
  test("advances and rewinds across 01 frame -> 02 capture -> 03 download", () => {
    expect(ROOM_FLOW_STEPS.map((step) => `${step.number} ${step.label}`)).toEqual([
      "01 Chọn khung ảnh",
      "02 Chụp ảnh",
      "03 Tải về máy",
    ]);
    expect(getNextRoomStep("frame")).toBe("capture");
    expect(getNextRoomStep("capture")).toBe("download");
    expect(getNextRoomStep("download")).toBe("download");
    expect(getPreviousRoomStep("download")).toBe("capture");
    expect(getPreviousRoomStep("capture")).toBe("frame");
    expect(getPreviousRoomStep("frame")).toBe("frame");

    expect(canEnterResultStep(3, 4)).toBe(false);
    expect(canEnterResultStep(4, 4)).toBe(true);
    expect(canEnterResultStep(2, 2)).toBe(true);
  });

  test("exposes all 4 required frame presets and enforces Merge effect minimum participants", () => {
    expect(ROOM_FRAME_PRESETS.map((preset) => preset.label)).toEqual([
      "4 dọc",
      "3 dọc",
      "2×2",
      "2 lớn",
    ]);
    expect(getRoomFramePreset("vertical-4").manifest.slots).toHaveLength(4);
    expect(getRoomFramePreset("vertical-3").manifest.slots).toHaveLength(3);
    expect(getRoomFramePreset("grid-2x2").manifest.slots).toHaveLength(4);
    expect(getRoomFramePreset("duo-2").manifest.slots).toHaveLength(2);

    const mergeEffect = BOOTH_EFFECTS.find((effect) => effect.id === "merge")!;
    expect(isEffectSelectable(mergeEffect, "solo", 1)).toBe(false);
    expect(isEffectSelectable(mergeEffect, "group", 1)).toBe(false);
    expect(isEffectSelectable(mergeEffect, "couple", 2)).toBe(true);
    expect(isEffectSelectable(mergeEffect, "group", 3)).toBe(true);
  });

  test("maps direct and wrapped MediaSource permission errors for CameraPermissionGuide", () => {
    expect(resolveCameraErrorReason({ name: "NotAllowedError" })).toBe("denied");
    expect(
      resolveCameraErrorReason(new Error("wrapped", { cause: { name: "NotFoundError" } })),
    ).toBe("not-found");
    expect(resolveCameraErrorReason({ name: "NotReadableError" })).toBe("in-use");
    expect(resolveCameraErrorReason(new Error("unknown"))).toBe("unknown");
  });
});

describe("host and member permissions via core/auth can()", () => {
  test("grants room management only to host and blocks member", () => {
    const hostPermissions = resolveRoomPermissions({
      userId: "host-quan",
      hostId: "host-quan",
    });
    const memberPermissions = resolveRoomPermissions({
      userId: "member-linh",
      hostId: "host-quan",
    });

    expect(hostPermissions).toEqual({
      canManageRoom: true,
      canStartShot: true,
      canSelectFrame: true,
      canLockRoom: true,
      canKickParticipant: true,
    });
    expect(memberPermissions).toEqual({
      canManageRoom: false,
      canStartShot: false,
      canSelectFrame: false,
      canLockRoom: false,
      canKickParticipant: false,
    });

    // Host can kick other members, never self; member cannot kick anyone.
    expect(
      canKickTargetParticipant({
        userId: "host-quan",
        hostId: "host-quan",
        target: SAMPLE_PARTICIPANTS[1],
      }),
    ).toBe(true);
    expect(
      canKickTargetParticipant({
        userId: "host-quan",
        hostId: "host-quan",
        target: SAMPLE_PARTICIPANTS[0],
      }),
    ).toBe(false);
    expect(
      canKickTargetParticipant({
        userId: "member-linh",
        hostId: "host-quan",
        target: SAMPLE_PARTICIPANTS[0],
      }),
    ).toBe(false);
  });

  test("renders Lock and Kick controls for host and hides them completely for member", () => {
    const videoRef = React.createRef<HTMLVideoElement>();
    const activeFrame = getRoomFramePreset("vertical-4");

    const hostHtml = renderToStaticMarkup(
      <BoothCaptureStep
        mode="group"
        roomCode="ABCxyz"
        currentIdentity="host-quan"
        hostIdentity="host-quan"
        participants={SAMPLE_PARTICIPANTS}
        readyByIdentity={{ "host-quan": true, "member-linh": false }}
        localReady
        onToggleReady={() => {}}
        isRoomLocked={false}
        onToggleLockRoom={() => {}}
        onKickParticipant={() => {}}
        permissions={resolveRoomPermissions({ userId: "host-quan", hostId: "host-quan" })}
        activeFrame={activeFrame}
        shots={[]}
        activeEffectId="original"
        onSelectEffect={() => {}}
        countdown={{
          sessionId: "session-ABCxyz",
          requestId: "req-1",
          round: 1,
          delayMs: 3000,
          endsAt: Date.now() + 2500,
          remainingMs: 2500,
          autoRemainingRounds: 3,
        }}
        flashActive={false}
        cameraActive={false}
        cameraLoading={false}
        cameraErrorReason={null}
        videoRef={videoRef}
        onToggleCamera={() => {}}
        onRetryCamera={() => {}}
        onStartAutoCapture={() => {}}
        onStartSingleCapture={() => {}}
        onContinueToResult={() => {}}
        onRetakeAll={() => {}}
        onChangeFrame={() => {}}
      />,
    );

    expect(hostHtml).toContain('data-slot="booth-participants-column"');
    expect(hostHtml).toContain('data-slot="room-lock-button"');
    expect(hostHtml).toContain("Khóa phòng");
    expect(hostHtml).toContain('data-slot="room-kick-button"');
    expect(hostHtml).toContain('data-target-identity="member-linh"');
    expect(hostHtml).toContain('data-slot="booth-countdown-overlay"');
    expect(hostHtml).toContain(">3<");
    expect(hostHtml).toContain("Đổi Frame");
    expect(hostHtml).toContain("Gốc");
    expect(hostHtml).toContain("Trắng đen");
    expect(hostHtml).toContain("Merge (từ 2 người)");
    expect(hostHtml).not.toMatch(/#[0-9a-fA-F]{3,8}/);

    const memberHtml = renderToStaticMarkup(
      <BoothCaptureStep
        mode="group"
        roomCode="ABCxyz"
        currentIdentity="member-linh"
        hostIdentity="host-quan"
        participants={SAMPLE_PARTICIPANTS}
        readyByIdentity={{ "host-quan": true, "member-linh": true }}
        localReady
        onToggleReady={() => {}}
        isRoomLocked={false}
        onToggleLockRoom={() => {}}
        onKickParticipant={() => {}}
        permissions={resolveRoomPermissions({ userId: "member-linh", hostId: "host-quan" })}
        activeFrame={activeFrame}
        shots={SAMPLE_SHOTS}
        activeEffectId="merge"
        onSelectEffect={() => {}}
        countdown={null}
        flashActive={false}
        cameraActive={false}
        cameraLoading={false}
        cameraErrorReason={null}
        videoRef={videoRef}
        onToggleCamera={() => {}}
        onRetryCamera={() => {}}
        onStartAutoCapture={() => {}}
        onStartSingleCapture={() => {}}
        onContinueToResult={() => {}}
        onRetakeAll={() => {}}
        onChangeFrame={() => {}}
      />,
    );

    // Member must NOT see host-only Lock or Kick buttons.
    expect(memberHtml).not.toContain('data-slot="room-lock-button"');
    expect(memberHtml).not.toContain('data-slot="room-kick-button"');
    // When all 4 slots are filled, CTA switches to "Tiếp tục chọn ảnh".
    expect(memberHtml).toContain('data-slot="booth-continue-result"');
    expect(memberHtml).toContain("Tiếp tục chọn ảnh");
    expect(memberHtml).toContain('data-slot="booth-ready-button"');
    expect(memberHtml).toContain("Đã READY");
    expect(memberHtml).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});

describe("3-step UI rendering, READY state, and CameraPermissionGuide", () => {
  test("renders Step 01 with 4 frames in FolderTabs, primary border highlight, READY button, and CameraPermissionGuide on error", () => {
    const html = renderToStaticMarkup(
      <LobbyFrameStep
        mode="group"
        selectedFrameId="grid-2x2"
        onSelectFrame={() => {}}
        permissions={resolveRoomPermissions({ userId: "host-quan", hostId: "host-quan" })}
        cameraActive={false}
        cameraLoading={false}
        cameraErrorReason="denied"
        onToggleCamera={() => {}}
        onRetryCamera={() => {}}
        micEnabled
        onToggleMic={() => {}}
        isReady
        onToggleReady={() => {}}
        readyCount={2}
        participantCount={2}
        onProceedToCapture={() => {}}
      />,
    );

    expect(html).toContain('data-slot="folder-tabs"');
    expect(html).toContain("4 dọc");
    expect(html).toContain("3 dọc");
    expect(html).toContain("2×2");
    expect(html).toContain("2 lớn");
    expect(html).toContain('data-frame-id="grid-2x2" data-selected="true"');
    expect(html).toContain("border-primary");
    expect(html).toContain('data-slot="lobby-ready-button"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain("Đã READY");
    expect(html).toContain('data-slot="lobby-proceed-capture"');
    expect(html).toContain("Chụp ảnh");
    expect(html).toContain('data-slot="camera-permission-guide"');
    expect(html).toContain('data-error-reason="denied"');
    expect(html).toContain("min-h-11");
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  test("renders Step 03 result preview with 4 quick frame options and Download/Share/Retake buttons", () => {
    const html = renderToStaticMarkup(
      <StripResultStep
        mode="group"
        roomCode="ABCxyz"
        activeFrame={getRoomFramePreset("vertical-4")}
        shots={SAMPLE_SHOTS}
        activeEffectId="original"
        onSelectFrame={() => {}}
        onDownload={() => {}}
        onShare={() => {}}
        onRetake={() => {}}
      />,
    );

    expect(html).toContain('data-slot="room-step-download"');
    expect(html).toContain('data-slot="strip-preview"');
    expect(html).toContain('data-slot="result-frame-grid"');
    expect(html).toContain("4 dọc");
    expect(html).toContain("3 dọc");
    expect(html).toContain("2×2");
    expect(html).toContain("2 lớn");
    expect(html).toContain('data-slot="result-download-button"');
    expect(html).toContain("Tải về");
    expect(html).toContain('data-slot="result-share-button"');
    expect(html).toContain("Chia sẻ");
    expect(html).toContain('data-slot="result-retake-button"');
    expect(html).toContain("Chụp lại");
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  test("renders RoomLobbyFlow across all 3 steps and toggles Room Code badge between group and solo modes", () => {
    const groupStep1Html = renderToStaticMarkup(
      <ToastProvider>
        <RoomLobbyFlow roomId="ABCxyz" mode="group" initialStep="frame" />
      </ToastProvider>,
    );
    expect(groupStep1Html).toContain('data-slot="step-bar"');
    expect(groupStep1Html).toContain(
      'data-step-id="frame" data-state="active" aria-current="step"',
    );
    expect(groupStep1Html).toContain('data-slot="step-bar-room-code"');
    expect(groupStep1Html).toContain("ABCxyz");
    expect(groupStep1Html).toContain("Copy");

    const soloStep2Html = renderToStaticMarkup(
      <ToastProvider>
        <RoomLobbyFlow roomId="ABCxyz" mode="solo" initialStep="capture" />
      </ToastProvider>,
    );
    expect(soloStep2Html).toContain(
      'data-step-id="capture" data-state="active" aria-current="step"',
    );
    expect(soloStep2Html).not.toContain('data-slot="step-bar-room-code"');
    expect(soloStep2Html).not.toContain('data-slot="booth-participants-column"');

    const groupStep3Html = renderToStaticMarkup(
      <ToastProvider>
        <RoomLobbyFlow
          roomId="ABCxyz"
          mode="couple"
          initialStep="download"
          initialShots={SAMPLE_SHOTS}
        />
      </ToastProvider>,
    );
    expect(groupStep3Html).toContain(
      'data-step-id="download" data-state="active" aria-current="step"',
    );
    expect(groupStep3Html).toContain('data-slot="room-step-download"');
    expect(groupStep3Html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});

describe("mock RoomPort and RoomBus synchronization for lobby and booth", () => {
  test("syncs READY, START_SHOT, SHOT_UPLOADED, lock, and kick between host and member peers", async () => {
    const roomId = `lobby-${crypto.randomUUID()}`;
    setMockRoomHostIdentity(roomId, "host-quan");

    const host = createMockRealtime({
      identity: "host-quan",
      getHostIdentity: getMockRoomHostIdentity,
      onRoomStateChanged: subscribeMockRoomMetadata,
    });
    const member = createMockRealtime({
      identity: "member-linh",
      getHostIdentity: getMockRoomHostIdentity,
      onRoomStateChanged: subscribeMockRoomMetadata,
    });
    activePeers.push(host, member);

    const onHostReady = vi.fn();
    const onMemberStartShot = vi.fn();
    const onHostUploaded = vi.fn();
    const onMemberRoomChanged = vi.fn();

    host.bus.on("READY", onHostReady);
    host.bus.on("SHOT_UPLOADED", onHostUploaded);
    member.bus.on("START_SHOT", onMemberStartShot);
    member.bus.on("ROOM_CHANGED", onMemberRoomChanged);

    await host.room.join({ roomId });
    await member.room.join({ roomId });

    await vi.waitFor(() => {
      expect(host.room.participants()).toHaveLength(2);
      expect(member.room.participants()).toHaveLength(2);
    });

    const hostId = getMockRoomHostIdentity(roomId);
    expect(can({ action: "manage-room", userId: "host-quan", hostId })).toBe(true);
    expect(can({ action: "manage-room", userId: "member-linh", hostId })).toBe(false);

    // Member sends READY; host receives it.
    await member.bus.send({ type: "READY", payload: { ready: true } });
    await vi.waitFor(() => {
      expect(onHostReady).toHaveBeenCalledWith(
        { ready: true },
        { identity: "member-linh", role: "member" },
      );
    });

    // Member cannot send START_SHOT; host succeeds and member receives countdown event.
    await expect(
      member.bus.send({
        type: "START_SHOT",
        payload: {
          sessionId: `session-${roomId}`,
          requestId: "req-blocked",
          round: 1,
          delayMs: 3000,
        },
      }),
    ).rejects.toThrow();

    await host.bus.send({
      type: "START_SHOT",
      payload: { sessionId: `session-${roomId}`, requestId: "req-1", round: 1, delayMs: 3000 },
    });
    await member.bus.send({ type: "SHOT_UPLOADED", payload: { round: 1 } });

    await vi.waitFor(() => {
      expect(onMemberStartShot).toHaveBeenCalledWith(
        { sessionId: `session-${roomId}`, requestId: "req-1", round: 1, delayMs: 3000 },
        { identity: "host-quan", role: "host" },
      );
      expect(onHostUploaded).toHaveBeenCalledWith(
        { round: 1 },
        { identity: "member-linh", role: "member" },
      );
    });

    // Host locks room and kicks member; metadata updates and ROOM_CHANGED propagates.
    setMockRoomLocked(roomId, true);
    kickMockRoomParticipant(roomId, "member-linh");
    await host.bus.send({ type: "ROOM_CHANGED" });

    expect(getMockRoomMetadata(roomId).isLocked).toBe(true);
    expect(getMockRoomMetadata(roomId).kickedIdentities).toContain("member-linh");
    await vi.waitFor(() => {
      expect(onMemberRoomChanged).toHaveBeenCalled();
    });
  });
});
