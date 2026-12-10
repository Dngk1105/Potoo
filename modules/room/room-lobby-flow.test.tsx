import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, test, vi } from "vitest";
import { createMockRealtime } from "@/core/adapters";
import { can } from "@/core/auth";
import type { RemoteMediaTrack, RoomParticipant } from "@/core/contracts";
import { ToastProvider } from "@/core/ui";
import {
  BOOTH_EFFECTS,
  BoothCaptureStep,
  BoothEffectsDialogBody,
  BoothMembersDialogBody,
  CameraPermissionDialogBody,
  LobbyFrameStep,
  LobbyStep,
  ROOM_FLOW_STEPS,
  ROOM_FRAME_PRESETS,
  RoomLobbyFlow,
  StripPreview,
  StripResultStep,
  WaitingRoomScreen,
  appendCapturedShot,
  applyFrameChangeToShots,
  applyRemoteShotSync,
  bumpMockRoomReadyReset,
  canEnterResultStep,
  canHostStartCapture,
  canKickTargetParticipant,
  captureSingleParticipantDataUrl,
  computeBoothCameraGrid,
  computeEqualBoothCameraGrid,
  detectNewlyJoinedParticipantIds,
  filterBoothGridParticipants,
  getMockRoomHostIdentity,
  getMockRoomMetadata,
  getNextRoomStep,
  getPreviousRoomStep,
  getRoomFramePreset,
  isEffectSelectable,
  kickMockRoomParticipant,
  mergeMonotonicRoomSyncSettings,
  mergeRoomSettingsForPatch,
  mergeStableRemoteVideoTracks,
  parseRoomSyncSettings,
  resetMockRoomStore,
  resetReadyMapForParticipants,
  resolveActiveTurnInfo,
  resolveCameraErrorReason,
  resolveRoomPermissions,
  resolveStepAfterRemoteShotSync,
  retakeAllCapturedShots,
  sanitizeRoomSettingsRecord,
  setMockRoomCamEnabled,
  setMockRoomEffectId,
  setMockRoomFrameId,
  setMockRoomHostIdentity,
  setMockRoomLocked,
  setMockRoomMode,
  setMockRoomReady,
  setMockRoomShotSync,
  shouldDeferRemoteResultStep,
  shouldKeepResultOpenAfterRoomEnd,
  subscribeMockRoomMetadata,
  syncRemoteVideoAttachment,
  undoLastCapturedShot,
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

describe("4-step room flow helpers and state transitions", () => {
  test("advances across 01 config -> 02 lobby -> 03 capture -> 04 result", () => {
    expect(ROOM_FLOW_STEPS.map((step) => `${step.number} ${step.label}`)).toEqual([
      "01 Cấu hình",
      "02 Lobby",
      "03 Chụp ảnh",
      "04 Kết thúc",
    ]);
    expect(getNextRoomStep("config")).toBe("lobby");
    expect(getNextRoomStep("lobby")).toBe("capture");
    expect(getNextRoomStep("capture")).toBe("result");
    expect(getNextRoomStep("result")).toBe("result");
    expect(getPreviousRoomStep("result")).toBe("capture");
    expect(getPreviousRoomStep("capture")).toBe("lobby");
    expect(getPreviousRoomStep("lobby")).toBe("config");
    expect(getPreviousRoomStep("config")).toBe("config");

    expect(canEnterResultStep(3, 4)).toBe(false);
    expect(canEnterResultStep(4, 4)).toBe(true);
    expect(canEnterResultStep(2, 2)).toBe(true);
  });

  test("exposes all 5 fixed frame presets (2, 3, 4, 6, 8) and enforces Merge effect minimum participants", () => {
    expect(ROOM_FRAME_PRESETS.map((preset) => preset.label)).toEqual([
      "2 ảnh",
      "3 ảnh",
      "4 ảnh",
      "6 ảnh",
      "8 ảnh",
    ]);
    expect(getRoomFramePreset("slots-2").manifest.slots).toHaveLength(2);
    expect(getRoomFramePreset("slots-3").manifest.slots).toHaveLength(3);
    expect(getRoomFramePreset("slots-4").manifest.slots).toHaveLength(4);
    expect(getRoomFramePreset("slots-6").manifest.slots).toHaveLength(6);
    expect(getRoomFramePreset("slots-8").manifest.slots).toHaveLength(8);
    // Legacy preset ids normalize safely.
    expect(getRoomFramePreset("vertical-4").manifest.slots).toHaveLength(4);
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

    // Secondary participant roster & effect bar move into toolbar-triggered Dialogs; main Booth renders toolbar buttons.
    expect(hostHtml).not.toContain('data-slot="booth-participants-column"');
    expect(hostHtml).not.toContain('data-slot="booth-effect-bar"');
    expect(hostHtml).toContain('data-slot="booth-toolbar"');
    expect(hostHtml).toContain('data-slot="booth-open-members-dialog-button"');
    expect(hostHtml).toContain("Thành viên (2)");
    expect(hostHtml).toContain('data-slot="booth-open-effects-dialog-button"');
    expect(hostHtml).toContain('data-slot="booth-countdown-overlay"');
    expect(hostHtml).toContain(">3<");
    expect(hostHtml).not.toContain('data-slot="booth-change-frame"');
    expect(hostHtml).not.toMatch(/#[0-9a-fA-F]{3,8}/);

    const hostMembersDialogHtml = renderToStaticMarkup(
      <BoothMembersDialogBody
        currentIdentity="host-quan"
        hostIdentity="host-quan"
        participants={SAMPLE_PARTICIPANTS}
        readyByIdentity={{ "host-quan": true, "member-linh": false }}
        isTileCameraOn={() => false}
        localReady
        onToggleReady={() => {}}
        isRoomLocked={false}
        onToggleLockRoom={() => {}}
        onKickParticipant={() => {}}
        permissions={resolveRoomPermissions({ userId: "host-quan", hostId: "host-quan" })}
      />,
    );
    expect(hostMembersDialogHtml).toContain('data-slot="booth-participants-list"');
    expect(hostMembersDialogHtml).toContain('data-slot="room-lock-button"');
    expect(hostMembersDialogHtml).toContain("Khóa phòng");
    expect(hostMembersDialogHtml).toContain('data-slot="room-kick-button"');
    expect(hostMembersDialogHtml).toContain('data-target-identity="member-linh"');

    const hostEffectsDialogHtml = renderToStaticMarkup(
      <BoothEffectsDialogBody
        mode="group"
        participantCount={2}
        canManageRoom
        activeEffectId="original"
        onSelectEffect={() => {}}
      />,
    );
    expect(hostEffectsDialogHtml).toContain('data-slot="booth-effect-bar"');
    expect(hostEffectsDialogHtml).toContain("Gốc");
    expect(hostEffectsDialogHtml).toContain("Trắng đen");
    expect(hostEffectsDialogHtml).toContain("Merge (từ 2 người)");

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

    // Member must NOT see host-only Lock or Kick buttons (verified inside BoothMembersDialogBody too).
    expect(memberHtml).toContain('data-slot="booth-continue-result"');
    expect(memberHtml).toContain("Xem kết quả phiên");
    expect(memberHtml).toContain('data-slot="booth-active-effect-badge"');
    expect(memberHtml).not.toMatch(/#[0-9a-fA-F]{3,8}/);

    const memberMembersDialogHtml = renderToStaticMarkup(
      <BoothMembersDialogBody
        currentIdentity="member-linh"
        hostIdentity="host-quan"
        participants={SAMPLE_PARTICIPANTS}
        readyByIdentity={{ "host-quan": true, "member-linh": true }}
        isTileCameraOn={() => false}
        localReady
        onToggleReady={() => {}}
        isRoomLocked={false}
        onToggleLockRoom={() => {}}
        onKickParticipant={() => {}}
        permissions={resolveRoomPermissions({ userId: "member-linh", hostId: "host-quan" })}
      />,
    );
    expect(memberMembersDialogHtml).not.toContain('data-slot="room-lock-button"');
    expect(memberMembersDialogHtml).not.toContain('data-slot="room-kick-button"');
    expect(memberMembersDialogHtml).toContain('data-slot="booth-ready-button"');
    expect(memberMembersDialogHtml).toContain("Đã READY");
  });
});

describe("4-step UI rendering, READY state, and CameraPermissionGuide", () => {
  test("renders Step 02 with 5 fixed frames in FolderTabs, primary border highlight, READY button, and CameraPermissionGuide on error", () => {
    const html = renderToStaticMarkup(
      <LobbyFrameStep
        mode="group"
        selectedFrameId="slots-4"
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
    expect(html).toContain("2 ảnh");
    expect(html).toContain("3 ảnh");
    expect(html).toContain("4 ảnh");
    expect(html).toContain("6 ảnh");
    expect(html).toContain("8 ảnh");
    expect(html).toContain(
      'data-frame-id="slots-4" data-slot-count="4" data-allowed="true" data-selected="true"',
    );
    expect(html).toContain("border-primary");
    expect(html).toContain('data-slot="lobby-ready-button"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain("Đã READY");
    expect(html).toContain('data-slot="lobby-proceed-capture"');
    expect(html).toContain("Chụp ảnh");
    expect(html).toContain('data-camera-error-dialog="open"');
    expect(html).not.toContain('data-slot="camera-permission-guide"');
    expect(html).toContain("min-h-11");
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);

    const dialogBodyHtml = renderToStaticMarkup(
      <CameraPermissionDialogBody errorReason="denied" onRetry={() => {}} onClose={() => {}} />,
    );
    expect(dialogBodyHtml).toContain('data-slot="camera-permission-guide"');
    expect(dialogBodyHtml).toContain('data-error-reason="denied"');
    expect(dialogBodyHtml).toContain('data-slot="camera-permission-close"');
    expect(dialogBodyHtml).toContain("Thử lại");
    expect(dialogBodyHtml).toContain("Đóng");
  });

  test("renders Step 04 result preview with Save/Discard, Next Session, and Finish actions", () => {
    const html = renderToStaticMarkup(
      <StripResultStep
        mode="group"
        roomCode="ABCxyz"
        activeFrame={getRoomFramePreset("slots-4")}
        shots={SAMPLE_SHOTS}
        activeEffectId="original"
        onSaveDraft={() => {}}
        onDiscardStrip={() => {}}
        onStartNextSession={() => {}}
        onFinishToGallery={() => {}}
        onFinishToStudio={() => {}}
      />,
    );

    expect(html).toContain('data-slot="room-step-result"');
    expect(html).toContain('data-slot="strip-preview"');
    expect(html).toContain('data-slot="result-save-draft-button"');
    expect(html).toContain("Lưu để chỉnh sau");
    expect(html).toContain('data-slot="result-discard-button"');
    expect(html).toContain("Xóa / Bỏ qua");
    expect(html).toContain('data-slot="result-next-session-button"');
    expect(html).toContain("Chụp phiên tiếp");
    expect(html).toContain('data-slot="result-finish-session-button"');
    expect(html).toContain("Kết thúc");
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  test("renders RoomLobbyFlow across config, lobby, capture, and result steps with oneWay sticky StepBar", () => {
    const hostConfigHtml = renderToStaticMarkup(
      <ToastProvider>
        <RoomLobbyFlow roomId="ABCxyz" initialRole="host" initialStep="config" />
      </ToastProvider>,
    );
    expect(hostConfigHtml).toContain('data-slot="step-bar"');
    expect(hostConfigHtml).toContain('data-one-way="true"');
    expect(hostConfigHtml).toContain(
      'data-step-id="config" data-state="active" data-locked="false" aria-current="step"',
    );
    expect(hostConfigHtml).toContain('data-slot="room-step-config"');
    // Config step hides room code sharing until Lobby.
    expect(hostConfigHtml).not.toContain('data-slot="step-bar-room-code"');

    const hostLobbyHtml = renderToStaticMarkup(
      <ToastProvider>
        <RoomLobbyFlow roomId="ABCxyz" initialRole="host" initialStep="lobby" />
      </ToastProvider>,
    );
    expect(hostLobbyHtml).toContain('data-slot="step-bar"');
    expect(hostLobbyHtml).toContain(
      'data-step-id="config" data-state="completed" data-locked="true"',
    );
    expect(hostLobbyHtml).toContain('aria-disabled="true"');
    expect(hostLobbyHtml).toContain(
      'data-step-id="lobby" data-state="active" data-locked="false" aria-current="step"',
    );
    expect(hostLobbyHtml).toContain('data-slot="step-bar-room-code"');
    expect(hostLobbyHtml).toContain("ABCxyz");
    expect(hostLobbyHtml).toContain('data-slot="lobby-3col-grid"');

    const soloCaptureHtml = renderToStaticMarkup(
      <ToastProvider>
        <RoomLobbyFlow roomId="ABCxyz" mode="solo" initialRole="host" initialStep="capture" />
      </ToastProvider>,
    );
    expect(soloCaptureHtml).toContain(
      'data-step-id="capture" data-state="active" data-locked="false" aria-current="step"',
    );
    expect(soloCaptureHtml).toContain(
      'data-step-id="lobby" data-state="completed" data-locked="true"',
    );
    expect(soloCaptureHtml).toContain('aria-disabled="true"');
    // Capture step hides top room code block to stay focused 100% on capture.
    expect(soloCaptureHtml).not.toContain('data-slot="step-bar-room-code"');
    expect(soloCaptureHtml).not.toContain('data-slot="booth-participants-column"');

    const groupResultHtml = renderToStaticMarkup(
      <ToastProvider>
        <RoomLobbyFlow
          roomId="ABCxyz"
          initialRole="host"
          initialStep="result"
          initialShots={SAMPLE_SHOTS}
        />
      </ToastProvider>,
    );
    expect(groupResultHtml).toContain(
      'data-step-id="result" data-state="active" data-locked="false" aria-current="step"',
    );
    expect(groupResultHtml).toContain('data-slot="room-step-result"');
    expect(groupResultHtml).not.toMatch(/#[0-9a-fA-F]{3,8}/);

    const serverRoleHostHtml = renderToStaticMarkup(
      <ToastProvider>
        <RoomLobbyFlow
          roomId="12345678-1234-4234-8234-123456789abc"
          roomPin="482910"
          mode="group"
          currentUserId="user-host"
          initialHostId="user-host"
          initialRole="host"
          initialStep="lobby"
        />
      </ToastProvider>,
    );
    expect(serverRoleHostHtml).toContain('data-role="host"');
    expect(serverRoleHostHtml).toContain("482 910");

    const serverRoleMemberHtml = renderToStaticMarkup(
      <ToastProvider>
        <RoomLobbyFlow
          roomId="12345678-1234-4234-8234-123456789abc"
          roomPin="482910"
          mode="group"
          currentUserId="user-member"
          initialHostId="user-host"
          initialRole="member"
          initialStep="lobby"
          initialRoomSettings={{ admittedIdentities: ["user-host", "user-member"] }}
        />
      </ToastProvider>,
    );
    expect(serverRoleMemberHtml).toContain('data-role="member"');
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

  test("syncs host frame selection, READY reset on frame change, and single-shot undo across peers", async () => {
    const roomId = `sync-${crypto.randomUUID()}`;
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

    const onMemberReadyReset = vi.fn();
    const onMemberRoomChanged = vi.fn();
    member.bus.on("READY", onMemberReadyReset);
    member.bus.on("ROOM_CHANGED", onMemberRoomChanged);

    await host.room.join({ roomId });
    await member.room.join({ roomId });

    await vi.waitFor(() => {
      expect(host.room.participants()).toHaveLength(2);
      expect(member.room.participants()).toHaveLength(2);
    });

    // Host switches frame and resets READY -> member receives both READY=false and synced frame metadata.
    setMockRoomFrameId(roomId, "slots-6");
    setMockRoomEffectId(roomId, "merge");
    const resetNonce = bumpMockRoomReadyReset(roomId);
    await host.bus.send({ type: "READY", payload: { ready: false } });
    await host.bus.send({ type: "ROOM_CHANGED" });

    expect(resetNonce).toBe(1);
    expect(getMockRoomMetadata(roomId).selectedFrameId).toBe("slots-6");
    expect(getMockRoomMetadata(roomId).activeEffectId).toBe("merge");

    await vi.waitFor(() => {
      expect(onMemberReadyReset).toHaveBeenCalledWith(
        { ready: false },
        { identity: "host-quan", role: "host" },
      );
      expect(onMemberRoomChanged).toHaveBeenCalled();
    });

    // Host undoes the latest shot -> synced via shotSync + ROOM_CHANGED.
    setMockRoomShotSync(roomId, { revision: 1, kind: "undo-last", shotCount: 2 });
    await host.bus.send({ type: "ROOM_CHANGED" });
    expect(getMockRoomMetadata(roomId).shotSync).toEqual({
      revision: 1,
      kind: "undo-last",
      shotCount: 2,
    });
  });
});

function buildParticipants(count: number, hostIndex = 0): readonly RoomParticipant[] {
  return Array.from({ length: count }, (_, index) => ({
    identity: index === hostIndex ? "host-quan" : `member-${index + 1}`,
    attributes: { role: index === hostIndex ? "host" : "member" },
  }));
}

/** Extract every opening <button ...> tag containing a given attribute substring. */
function findButtonTags(html: string, marker: string): string[] {
  const tags = html.match(/<button\b[^>]*>/g) ?? [];
  return tags.filter((tag) => tag.includes(marker));
}

describe("Step 02 frame grid (5 fixed presets), read-only member gate, and optional camera", () => {
  test("renders all 5 fixed frames in a single grid and locks frame selection for member", () => {
    const memberHtml = renderToStaticMarkup(
      <LobbyFrameStep
        mode="group"
        selectedFrameId="slots-6"
        onSelectFrame={() => {}}
        permissions={resolveRoomPermissions({ userId: "member-linh", hostId: "host-quan" })}
        cameraActive={false}
        cameraLoading={false}
        cameraErrorReason={null}
        onToggleCamera={() => {}}
        onRetryCamera={() => {}}
        micEnabled
        onToggleMic={() => {}}
        isReady={false}
        onToggleReady={() => {}}
        readyCount={1}
        participantCount={3}
        onProceedToCapture={() => {}}
      />,
    );

    expect(memberHtml).toContain("Chọn khung ảnh");
    expect(memberHtml).toContain('data-slot="lobby-frame-grid" data-readonly="true"');
    expect(memberHtml).toContain('data-slot="lobby-member-frame-readonly-badge"');

    // Every frame button is disabled/read-only for member while showing the host-synced selection.
    const frameButtons = findButtonTags(memberHtml, 'data-slot="lobby-frame-option"');
    expect(frameButtons).toHaveLength(5);
    expect(frameButtons.every((tag) => tag.includes('disabled=""'))).toBe(true);
    expect(memberHtml).toContain(
      'data-frame-id="slots-6" data-slot-count="6" data-allowed="true" data-selected="true"',
    );

    // Member waits for host to start capture instead of clicking proceed.
    expect(memberHtml).toContain('data-slot="frame-member-wait-capture-badge"');
    expect(memberHtml).not.toContain('data-slot="lobby-proceed-capture"');
  });
});

describe("Symmetric camera grid (1-4 participants, even/odd) and camera-off members", () => {
  test("computes exact symmetric layouts for 1..4 participants with zero overlap and full area coverage", () => {
    const expectedPatterns: Record<number, { cols: number; rows: number; pattern: string }> = {
      1: { cols: 1, rows: 1, pattern: "1x1" },
      2: { cols: 2, rows: 1, pattern: "1x2" },
      3: { cols: 2, rows: 2, pattern: "odd-3" },
      4: { cols: 2, rows: 2, pattern: "2x2" },
    };

    for (let count = 1; count <= 4; count += 1) {
      // Place host at a non-zero index when possible to verify host promotion.
      const hostIndex = count >= 3 ? Math.floor(count / 2) : 0;
      const participants = buildParticipants(count, hostIndex);
      const layout = computeBoothCameraGrid(participants, "host-quan");

      expect(layout.cols).toBe(expectedPatterns[count].cols);
      expect(layout.rows).toBe(expectedPatterns[count].rows);
      expect(layout.pattern).toBe(expectedPatterns[count].pattern);
      expect(layout.tiles).toHaveLength(count);

      // Verify exact full coverage and zero cell overlap.
      const covered = new Set<string>();
      for (const tile of layout.tiles) {
        expect(tile.colStart).toBeGreaterThanOrEqual(0);
        expect(tile.rowStart).toBeGreaterThanOrEqual(0);
        expect(tile.colStart + tile.colSpan).toBeLessThanOrEqual(layout.cols);
        expect(tile.rowStart + tile.rowSpan).toBeLessThanOrEqual(layout.rows);
        for (let c = tile.colStart; c < tile.colStart + tile.colSpan; c += 1) {
          for (let r = tile.rowStart; r < tile.rowStart + tile.rowSpan; r += 1) {
            const key = `${c}:${r}`;
            expect(covered.has(key)).toBe(false);
            covered.add(key);
          }
        }
      }
      expect(covered.size).toBe(layout.cols * layout.rows);

      if (count > 1 && count % 2 === 1) {
        // Odd (3, 5, 7): host occupies the largest featured tile (rowSpan=2), members are equal 1x1.
        const hostTile = layout.tiles[0];
        expect(hostTile.participant.identity).toBe("host-quan");
        expect(hostTile.isFeaturedHost).toBe(true);
        expect(hostTile.rowSpan).toBe(2);
        for (const memberTile of layout.tiles.slice(1)) {
          expect(memberTile.isFeaturedHost).toBe(false);
          expect(memberTile.colSpan).toBe(1);
          expect(memberTile.rowSpan).toBe(1);
        }
      } else {
        // 1 or even (2, 4, 6, 8): every tile is equal 1x1.
        for (const tile of layout.tiles) {
          expect(tile.colSpan).toBe(1);
          expect(tile.rowSpan).toBe(1);
        }
      }
    }
  });

  test("renders equal camera grid with active-turn highlight & full-frame per-slot capture", () => {
    const videoRef = React.createRef<HTMLVideoElement>();
    const threeParticipants = buildParticipants(3, 0);

    // Equal camera grid layouts for 1..4 participants without hiding camera-off members.
    expect(computeEqualBoothCameraGrid(buildParticipants(1, 0), "host-quan").pattern).toBe("1x1");
    expect(computeEqualBoothCameraGrid(buildParticipants(2, 0), "host-quan").pattern).toBe("1x2");
    expect(computeEqualBoothCameraGrid(buildParticipants(3, 0), "host-quan").pattern).toBe("1x3");
    expect(computeEqualBoothCameraGrid(buildParticipants(4, 0), "host-quan").pattern).toBe("2x2");

    // Round 1/4: Host camera ON, member-2 OFF, member-3 ON -> ALL 3 stay on equal 1x3 grid;
    // host-quan has active-turn border & badge for Slot 1.
    const hostCamOnHtml = renderToStaticMarkup(
      <BoothCaptureStep
        mode="group"
        roomCode="ABCxyz"
        currentIdentity="host-quan"
        hostIdentity="host-quan"
        participants={threeParticipants}
        readyByIdentity={{ "host-quan": true, "member-2": true, "member-3": false }}
        localReady
        onToggleReady={() => {}}
        isRoomLocked={false}
        onToggleLockRoom={() => {}}
        onKickParticipant={() => {}}
        permissions={resolveRoomPermissions({ userId: "host-quan", hostId: "host-quan" })}
        activeFrame={getRoomFramePreset("vertical-4")}
        shots={[]}
        slotAssignments={["host-quan", "member-2", "member-3", "host-quan"]}
        activeEffectId="original"
        onSelectEffect={() => {}}
        countdown={null}
        flashActive={false}
        cameraActive
        cameraLoading={false}
        cameraErrorReason={null}
        cameraActiveByIdentity={{ "host-quan": true, "member-2": false, "member-3": true }}
        videoRef={videoRef}
        onToggleCamera={() => {}}
        onRetryCamera={() => {}}
        onStartAutoCapture={() => {}}
        onStartSingleCapture={() => {}}
        onContinueToResult={() => {}}
        onRetakeAll={() => {}}
        onUndoLastShot={() => {}}
        onChangeFrame={() => {}}
      />,
    );

    expect(hostCamOnHtml).toContain('data-grid-pattern="1x3"');
    expect(hostCamOnHtml).toContain(
      'data-identity="host-quan" data-role="host" data-featured-host="false" data-active-turn="true" data-assigned-slot="1"',
    );
    expect(hostCamOnHtml).toContain(
      'data-identity="member-2" data-role="member" data-featured-host="false" data-active-turn="false"',
    );
    expect(hostCamOnHtml).toContain("member-2 chưa bật camera");
    expect(hostCamOnHtml).toContain('data-identity="member-3" data-role="member"');
    expect(hostCamOnHtml).toContain('data-slot="booth-turn-banner"');
    expect(hostCamOnHtml).toContain("Round 1/4 · Lượt của host-quan · Slot 1");
    expect(hostCamOnHtml).toContain('data-slot="booth-active-turn-tile-badge"');

    // Round 2/4 (1 shot already captured) shifts active turn highlight to member-2 / Slot 2.
    const round2Html = renderToStaticMarkup(
      <BoothCaptureStep
        mode="group"
        roomCode="ABCxyz"
        currentIdentity="host-quan"
        hostIdentity="host-quan"
        participants={threeParticipants}
        readyByIdentity={{ "host-quan": true, "member-2": true, "member-3": true }}
        localReady
        onToggleReady={() => {}}
        isRoomLocked={false}
        onToggleLockRoom={() => {}}
        onKickParticipant={() => {}}
        permissions={resolveRoomPermissions({ userId: "host-quan", hostId: "host-quan" })}
        activeFrame={getRoomFramePreset("vertical-4")}
        shots={[SAMPLE_SHOTS[0]]}
        slotAssignments={["host-quan", "member-2", "member-3", "host-quan"]}
        activeEffectId="original"
        onSelectEffect={() => {}}
        countdown={null}
        flashActive={false}
        cameraActive
        cameraLoading={false}
        cameraErrorReason={null}
        cameraActiveByIdentity={{ "host-quan": true, "member-2": true, "member-3": true }}
        videoRef={videoRef}
        onToggleCamera={() => {}}
        onRetryCamera={() => {}}
        onStartAutoCapture={() => {}}
        onStartSingleCapture={() => {}}
        onContinueToResult={() => {}}
        onRetakeAll={() => {}}
        onUndoLastShot={() => {}}
        onChangeFrame={() => {}}
      />,
    );
    expect(round2Html).toContain("Round 2/4 · Lượt của member-2 · Slot 2");
    expect(round2Html).toContain(
      'data-identity="member-2" data-role="member" data-featured-host="false" data-active-turn="true" data-assigned-slot="2"',
    );
    expect(round2Html).toContain(
      'data-identity="host-quan" data-role="host" data-featured-host="false" data-active-turn="false"',
    );

    const membersOffDialogHtml = renderToStaticMarkup(
      <BoothMembersDialogBody
        currentIdentity="host-quan"
        hostIdentity="host-quan"
        participants={threeParticipants}
        readyByIdentity={{ "host-quan": true, "member-2": true, "member-3": false }}
        isTileCameraOn={(id) => id !== "member-2"}
        localReady
        onToggleReady={() => {}}
        isRoomLocked={false}
        onToggleLockRoom={() => {}}
        onKickParticipant={() => {}}
        permissions={resolveRoomPermissions({ userId: "host-quan", hostId: "host-quan" })}
      />,
    );
    expect(membersOffDialogHtml).toContain(
      'data-slot="booth-participant-row" data-identity="member-2"',
    );
    expect(membersOffDialogHtml).toContain("Tắt cam");
    // Host camera is ON -> capture buttons are enabled and camera-required hint is absent.
    expect(hostCamOnHtml).not.toContain('data-slot="booth-host-camera-required-hint"');
    const autoOnBtns = findButtonTags(hostCamOnHtml, 'data-slot="booth-auto-capture"');
    const singleOnBtns = findButtonTags(hostCamOnHtml, 'data-slot="booth-single-capture"');
    expect(autoOnBtns).toHaveLength(1);
    expect(singleOnBtns).toHaveLength(1);
    expect(autoOnBtns[0]).not.toContain('disabled=""');
    expect(singleOnBtns[0]).not.toContain('disabled=""');

    // Per-slot owner metadata in StripPreview renders slot assignee & owner badges without per-slot delete.
    const perSlotShot: CapturedShot = {
      id: "shot-single-1",
      round: 1,
      slotIndex: 0,
      ownerIdentity: "member-3",
      capturedAt: "12:00:00",
      effectId: "original",
      dataUrl: "data:image/jpeg;base64,ZmFrZQ==",
      participantCount: 3,
    };
    const stripHtml = renderToStaticMarkup(
      <StripPreview
        preset={getRoomFramePreset("vertical-4")}
        shots={[perSlotShot]}
        slotAssignments={["member-3", "host-quan", "member-2", "member-3"]}
        effectId="original"
      />,
    );
    expect(stripHtml).toContain('data-slot="strip-slot-owner-badge"');
    expect(stripHtml).toContain("member-3");
    expect(stripHtml).toContain('data-slot="strip-slot-assignee"');
    expect(stripHtml).not.toContain('data-slot="strip-delete-slot-button"');
    expect(stripHtml).not.toContain("bg-white");
    expect(stripHtml).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  test("disables capture buttons and shows hint when host camera is OFF", () => {
    const videoRef = React.createRef<HTMLVideoElement>();
    expect(
      canHostStartCapture({
        canStartShot: true,
        cameraActive: false,
        isCountingDown: false,
        allSlotsFilled: false,
      }),
    ).toBe(false);
    expect(
      canHostStartCapture({
        canStartShot: true,
        cameraActive: true,
        isCountingDown: false,
        allSlotsFilled: false,
      }),
    ).toBe(true);

    const html = renderToStaticMarkup(
      <BoothCaptureStep
        mode="group"
        roomCode="ABCxyz"
        currentIdentity="host-quan"
        hostIdentity="host-quan"
        participants={SAMPLE_PARTICIPANTS}
        readyByIdentity={{ "host-quan": true }}
        localReady
        onToggleReady={() => {}}
        isRoomLocked={false}
        onToggleLockRoom={() => {}}
        onKickParticipant={() => {}}
        permissions={resolveRoomPermissions({ userId: "host-quan", hostId: "host-quan" })}
        activeFrame={getRoomFramePreset("vertical-4")}
        shots={[]}
        activeEffectId="original"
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

    expect(html).toContain('data-slot="booth-host-camera-required-hint"');
    const autoOffBtns = findButtonTags(html, 'data-slot="booth-auto-capture"');
    const singleOffBtns = findButtonTags(html, 'data-slot="booth-single-capture"');
    expect(autoOffBtns).toHaveLength(1);
    expect(singleOffBtns).toHaveLength(1);
    expect(autoOffBtns[0]).toContain('disabled=""');
    expect(singleOffBtns[0]).toContain('disabled=""');
  });

  test("displays all 4 admitted participants in scrollable list for both host and member", () => {
    const videoRef = React.createRef<HTMLVideoElement>();
    const fourParticipants = buildParticipants(4, 0);
    const allFourCamOn = Object.fromEntries(
      fourParticipants.map((participant) => [participant.identity, true]),
    );

    for (const viewerIdentity of ["host-quan", "member-4"]) {
      const html = renderToStaticMarkup(
        <BoothCaptureStep
          mode="group"
          roomCode="ABCxyz"
          currentIdentity={viewerIdentity}
          hostIdentity="host-quan"
          participants={fourParticipants}
          readyByIdentity={{}}
          localReady={false}
          onToggleReady={() => {}}
          isRoomLocked={false}
          onToggleLockRoom={() => {}}
          onKickParticipant={() => {}}
          permissions={resolveRoomPermissions({
            userId: viewerIdentity,
            hostId: "host-quan",
          })}
          activeFrame={getRoomFramePreset("slots-4")}
          shots={[]}
          activeEffectId="original"
          onSelectEffect={() => {}}
          countdown={null}
          flashActive={false}
          cameraActive
          cameraLoading={false}
          cameraErrorReason={null}
          camEnabledByIdentity={allFourCamOn}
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

      expect(html).toContain('data-slot="booth-open-members-dialog-button"');
      expect(html).toContain("Thành viên (4)");
      expect(html).toContain('data-grid-pattern="2x2"');
      for (const participant of fourParticipants) {
        expect(html).toContain(`data-identity="${participant.identity}"`);
      }

      const dialogListHtml = renderToStaticMarkup(
        <BoothMembersDialogBody
          currentIdentity={viewerIdentity}
          hostIdentity="host-quan"
          participants={fourParticipants}
          readyByIdentity={{}}
          isTileCameraOn={() => true}
          localReady={false}
          onToggleReady={() => {}}
          isRoomLocked={false}
          onToggleLockRoom={() => {}}
          onKickParticipant={() => {}}
          permissions={resolveRoomPermissions({
            userId: viewerIdentity,
            hostId: "host-quan",
          })}
        />,
      );
      expect(dialogListHtml).toContain('data-participant-count="4"');
      expect(dialogListHtml).toContain("overflow-y-auto");
      for (const participant of fourParticipants) {
        expect(dialogListHtml).toContain(`data-identity="${participant.identity}"`);
      }
    }
  });
});

describe("Host-only Booth controls (Merge, delete slot, retake confirm, Đổi Frame) and single-shot Undo", () => {
  test("blocks member from Merge, delete slot, retake, Đổi Frame, and Undo while exposing them to host", () => {
    const videoRef = React.createRef<HTMLVideoElement>();
    const mergeEffect = BOOTH_EFFECTS.find((effect) => effect.id === "merge")!;

    // Merge permission gate via canManageRoom + solo mode.
    expect(isEffectSelectable(mergeEffect, "group", 3, false)).toBe(false);
    expect(isEffectSelectable(mergeEffect, "solo", 1, true)).toBe(false);
    expect(isEffectSelectable(mergeEffect, "group", 3, true)).toBe(true);

    const twoShots = SAMPLE_SHOTS.slice(0, 2);

    const memberHtml = renderToStaticMarkup(
      <BoothCaptureStep
        mode="group"
        roomCode="ABCxyz"
        currentIdentity="member-linh"
        hostIdentity="host-quan"
        participants={buildParticipants(3, 0)}
        readyByIdentity={{}}
        localReady={false}
        onToggleReady={() => {}}
        isRoomLocked={false}
        onToggleLockRoom={() => {}}
        onKickParticipant={() => {}}
        permissions={resolveRoomPermissions({ userId: "member-linh", hostId: "host-quan" })}
        activeFrame={getRoomFramePreset("vertical-4")}
        shots={twoShots}
        canUndoLastShot
        activeEffectId="original"
        onSelectEffect={() => {}}
        countdown={null}
        flashActive={false}
        cameraActive
        cameraLoading={false}
        cameraErrorReason={null}
        videoRef={videoRef}
        onToggleCamera={() => {}}
        onRetryCamera={() => {}}
        onStartAutoCapture={() => {}}
        onStartSingleCapture={() => {}}
        onContinueToResult={() => {}}
        onRetakeAll={() => {}}
        onUndoLastShot={() => {}}
        onChangeFrame={() => {}}
      />,
    );

    // Member MUST NOT see host-only controls and Merge button MUST be disabled inside BoothEffectsDialogBody.
    expect(memberHtml).not.toContain('data-slot="booth-effect-bar"');
    expect(memberHtml).not.toContain('data-slot="strip-delete-slot-button"');
    expect(memberHtml).not.toContain('data-slot="booth-retake-all-button"');
    expect(memberHtml).not.toContain('data-slot="booth-retake-button"');
    expect(memberHtml).not.toContain('data-slot="booth-change-frame"');
    expect(memberHtml).not.toContain('data-slot="booth-undo-last-shot"');

    const memberEffectsHtml = renderToStaticMarkup(
      <BoothEffectsDialogBody
        mode="group"
        participantCount={3}
        canManageRoom={false}
        activeEffectId="original"
        onSelectEffect={() => {}}
      />,
    );
    const memberMergeBtns = findButtonTags(memberEffectsHtml, 'data-effect-id="merge"');
    expect(memberMergeBtns).toHaveLength(1);
    expect(memberMergeBtns[0]).toContain('disabled=""');

    const hostHtml = renderToStaticMarkup(
      <BoothCaptureStep
        mode="group"
        roomCode="ABCxyz"
        currentIdentity="host-quan"
        hostIdentity="host-quan"
        participants={buildParticipants(3, 0)}
        readyByIdentity={{}}
        localReady
        onToggleReady={() => {}}
        isRoomLocked={false}
        onToggleLockRoom={() => {}}
        onKickParticipant={() => {}}
        permissions={resolveRoomPermissions({ userId: "host-quan", hostId: "host-quan" })}
        activeFrame={getRoomFramePreset("vertical-4")}
        shots={twoShots}
        canUndoLastShot
        activeEffectId="original"
        onSelectEffect={() => {}}
        countdown={null}
        flashActive={false}
        cameraActive
        cameraLoading={false}
        cameraErrorReason={null}
        videoRef={videoRef}
        onToggleCamera={() => {}}
        onRetryCamera={() => {}}
        onStartAutoCapture={() => {}}
        onStartSingleCapture={() => {}}
        onContinueToResult={() => {}}
        onRetakeAll={() => {}}
        onUndoLastShot={() => {}}
        onChangeFrame={() => {}}
      />,
    );

    // Host sees enabled Merge (inside BoothEffectsDialogBody), Undo, and dialog-gated Retake All.
    const hostEffectsHtml = renderToStaticMarkup(
      <BoothEffectsDialogBody
        mode="group"
        participantCount={3}
        canManageRoom
        activeEffectId="original"
        onSelectEffect={() => {}}
      />,
    );
    const hostMergeBtns = findButtonTags(hostEffectsHtml, 'data-effect-id="merge"');
    expect(hostMergeBtns).toHaveLength(1);
    expect(hostMergeBtns[0]).not.toContain('disabled=""');
    expect(hostHtml).not.toContain('data-slot="booth-effect-bar"');
    expect(hostHtml).not.toContain('data-slot="strip-delete-slot-button"');
    expect(hostHtml).not.toContain('data-slot="booth-change-frame"');
    const hostUndoBtns = findButtonTags(hostHtml, 'data-slot="booth-undo-last-shot"');
    expect(hostUndoBtns).toHaveLength(1);
    expect(hostUndoBtns[0]).not.toContain('disabled=""');
    expect(hostHtml).toContain('data-slot="booth-retake-all-button"');
    expect(hostHtml).toContain('aria-haspopup="dialog"');

    // When canUndoLastShot is false (e.g. already undone once), Undo button is disabled for host.
    const hostUndoUsedHtml = renderToStaticMarkup(
      <BoothCaptureStep
        mode="group"
        roomCode="ABCxyz"
        currentIdentity="host-quan"
        hostIdentity="host-quan"
        participants={buildParticipants(3, 0)}
        readyByIdentity={{}}
        localReady
        onToggleReady={() => {}}
        isRoomLocked={false}
        onToggleLockRoom={() => {}}
        onKickParticipant={() => {}}
        permissions={resolveRoomPermissions({ userId: "host-quan", hostId: "host-quan" })}
        activeFrame={getRoomFramePreset("vertical-4")}
        shots={twoShots}
        canUndoLastShot={false}
        activeEffectId="original"
        onSelectEffect={() => {}}
        countdown={null}
        flashActive={false}
        cameraActive
        cameraLoading={false}
        cameraErrorReason={null}
        videoRef={videoRef}
        onToggleCamera={() => {}}
        onRetryCamera={() => {}}
        onStartAutoCapture={() => {}}
        onStartSingleCapture={() => {}}
        onContinueToResult={() => {}}
        onRetakeAll={() => {}}
        onUndoLastShot={() => {}}
        onChangeFrame={() => {}}
      />,
    );
    const disabledUndoBtns = findButtonTags(hostUndoUsedHtml, 'data-slot="booth-undo-last-shot"');
    expect(disabledUndoBtns).toHaveLength(1);
    expect(disabledUndoBtns[0]).toContain('disabled=""');

    // Empty and over-capacity (>4) camera grid edge cases.
    expect(computeBoothCameraGrid([], null)).toEqual({
      cols: 1,
      rows: 1,
      pattern: "1x1",
      tiles: [],
    });
    expect(computeBoothCameraGrid(buildParticipants(6, 0), "host-quan").tiles).toHaveLength(4);

    // Step 04 hides next-session button for member while letting member save/discard/finish independently.
    const memberResultHtml = renderToStaticMarkup(
      <StripResultStep
        mode="group"
        roomCode="ABCxyz"
        activeFrame={getRoomFramePreset("slots-4")}
        shots={SAMPLE_SHOTS}
        activeEffectId="original"
        canStartAnotherSession={false}
        onSaveDraft={() => {}}
        onDiscardStrip={() => {}}
        onStartNextSession={() => {}}
        onFinishToGallery={() => {}}
        onFinishToStudio={() => {}}
      />,
    );
    expect(memberResultHtml).not.toContain('data-slot="result-next-session-button"');
    expect(memberResultHtml).toContain('data-slot="result-save-draft-button"');
    expect(memberResultHtml).toContain('data-slot="result-discard-button"');
    expect(memberResultHtml).toContain('data-slot="result-finish-session-button"');
  });

  test("enforces single-shot undo state machine (canUndoLastShot) and synced shot/READY helpers", () => {
    let state = { shots: [] as readonly CapturedShot[], canUndoLastShot: false };

    // Capture shot 1 -> canUndoLastShot becomes true.
    state = appendCapturedShot(state, SAMPLE_SHOTS[0], 4);
    expect(state.shots).toHaveLength(1);
    expect(state.canUndoLastShot).toBe(true);

    // Capture shot 2 -> canUndoLastShot stays true.
    state = appendCapturedShot(state, SAMPLE_SHOTS[1], 4);
    expect(state.shots).toHaveLength(2);
    expect(state.canUndoLastShot).toBe(true);

    // Member cannot undo.
    const memberAttempt = undoLastCapturedShot(state, false);
    expect(memberAttempt).toBe(state);

    // Host undoes ONCE -> only shot 2 removed, canUndoLastShot resets to false.
    state = undoLastCapturedShot(state, true);
    expect(state.shots.map((item) => item.id)).toEqual(["shot-1"]);
    expect(state.canUndoLastShot).toBe(false);

    // Second undo attempt is a no-op (cannot undo shot 1).
    const secondUndo = undoLastCapturedShot(state, true);
    expect(secondUndo).toBe(state);
    expect(secondUndo.shots).toHaveLength(1);

    // Capturing shot 3 re-enables canUndoLastShot.
    state = appendCapturedShot(state, SAMPLE_SHOTS[2], 4);
    expect(state.canUndoLastShot).toBe(true);

    // Frame change trims shots and resets canUndoLastShot.
    const fullState = { shots: SAMPLE_SHOTS, canUndoLastShot: true };
    const trimmed = applyFrameChangeToShots(fullState, 2);
    expect(trimmed.shots).toHaveLength(2);
    expect(trimmed.canUndoLastShot).toBe(false);

    // Retake clears all shots and resets canUndoLastShot (host only).
    expect(retakeAllCapturedShots(fullState, false)).toBe(fullState);
    expect(retakeAllCapturedShots(fullState, true)).toEqual({
      shots: [],
      canUndoLastShot: false,
    });

    // Remote shot sync applies undo-last and retake-all cleanly on peers.
    const afterRemoteUndo = applyRemoteShotSync(fullState, {
      revision: 1,
      kind: "undo-last",
      shotCount: 3,
    });
    expect(afterRemoteUndo.shots).toHaveLength(3);
    expect(afterRemoteUndo.canUndoLastShot).toBe(false);

    const afterRemoteRetake = applyRemoteShotSync(afterRemoteUndo, {
      revision: 2,
      kind: "retake-all",
      shotCount: 0,
    });
    expect(afterRemoteRetake.shots).toHaveLength(0);

    // READY reset helper resets every participant to false ("Chờ").
    const resetMap = resetReadyMapForParticipants(SAMPLE_PARTICIPANTS, "host-quan", {
      "host-quan": true,
      "member-linh": true,
    });
    expect(resetMap).toEqual({ "host-quan": false, "member-linh": false });

    // Settings parser validates synced frame, effect, readyResetNonce, and shotSync safely.
    expect(
      parseRoomSyncSettings({
        framePresetId: "slots-6",
        effectId: "merge",
        readyResetNonce: 4,
        shotSync: { revision: 2, kind: "undo-last", shotCount: 1 },
      }),
    ).toEqual({
      framePresetId: "slots-6",
      effectId: "merge",
      readyResetNonce: 4,
      shotSync: { revision: 2, kind: "undo-last", shotCount: 1 },
    });
    expect(parseRoomSyncSettings({ framePresetId: "bad", readyResetNonce: -1 })).toEqual({});
  });

  test("hydrates initialRoomSettings from SSR while enforcing solo Merge fallback", () => {
    const groupMergeHtml = renderToStaticMarkup(
      <ToastProvider>
        <RoomLobbyFlow
          roomId="12345678-1234-4234-8234-123456789abc"
          roomPin="482910"
          mode="group"
          currentUserId="member-linh"
          initialHostId="host-quan"
          initialRole="member"
          initialStep="capture"
          initialFrameId="slots-6"
          initialParticipants={SAMPLE_PARTICIPANTS}
          initialRoomSettings={{
            admittedIdentities: ["host-quan", "member-linh"],
            framePresetId: "slots-6",
            effectId: "merge",
            readyResetNonce: 4,
            shotSync: { revision: 3, kind: "undo-last", shotCount: 1 },
          }}
        />
      </ToastProvider>,
    );
    expect(groupMergeHtml).toContain('data-slot="booth-merge-indicator"');
    expect(groupMergeHtml).toContain('data-frame-id="slots-6"');

    // In solo mode, even if rooms.settings carries effectId="merge", it MUST fall back to original.
    const soloFallbackHtml = renderToStaticMarkup(
      <ToastProvider>
        <RoomLobbyFlow
          roomId="12345678-1234-4234-8234-123456789abc"
          mode="solo"
          currentUserId="host-quan"
          initialHostId="host-quan"
          initialRole="host"
          initialStep="capture"
          initialRoomSettings={{
            framePresetId: "slots-4",
            effectId: "merge",
            readyResetNonce: 2,
          }}
        />
      </ToastProvider>,
    );
    expect(soloFallbackHtml).not.toContain('data-slot="booth-merge-indicator"');
    expect(soloFallbackHtml).toContain('data-effect-id="original"');
  });

  test("moves member out of Step 04 (result) back to Step 03 (capture) on remote retake-all or insufficient shots", () => {
    // Member on Step 04 receives retake-all -> must return to Step 03 (capture).
    expect(
      resolveStepAfterRemoteShotSync(
        "result",
        { revision: 1, kind: "retake-all", shotCount: 0 },
        4,
      ),
    ).toBe("capture");

    // Peers already on config or capture stay where they are on retake-all.
    expect(
      resolveStepAfterRemoteShotSync(
        "config",
        { revision: 1, kind: "retake-all", shotCount: 0 },
        4,
      ),
    ).toBe("config");
    expect(
      resolveStepAfterRemoteShotSync(
        "capture",
        { revision: 1, kind: "retake-all", shotCount: 0 },
        4,
      ),
    ).toBe("capture");

    // Member on Step 04 receives undo-last that leaves fewer shots than required slots -> returns to capture.
    expect(
      resolveStepAfterRemoteShotSync("result", { revision: 2, kind: "undo-last", shotCount: 3 }, 4),
    ).toBe("capture");

    // Member on Step 04 stays on result if remaining shots still fill the active frame (e.g. slots-2).
    expect(
      resolveStepAfterRemoteShotSync("result", { revision: 3, kind: "undo-last", shotCount: 2 }, 2),
    ).toBe("result");
  });

  test("preserves unknown rooms.settings keys when patching ui-shell sync settings and strips prototype keys", () => {
    expect(sanitizeRoomSettingsRecord(null)).toEqual({});
    expect(sanitizeRoomSettingsRecord(["invalid"])).toEqual({});
    expect(sanitizeRoomSettingsRecord("raw")).toEqual({});

    const malicious = JSON.parse(
      '{"__proto__":{"polluted":true},"constructor":"bad","prototype":"bad","editor":{"stickers":["heart"],"constructor":"nope"},"countdownSec":5}',
    ) as Record<string, unknown>;
    const sanitized = sanitizeRoomSettingsRecord(malicious);
    expect(sanitized).toEqual({
      editor: { stickers: ["heart"] },
      countdownSec: 5,
    });
    expect(Object.prototype.hasOwnProperty.call(sanitized, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(sanitized, "constructor")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(sanitized, "prototype")).toBe(false);

    const existingRaw: Record<string, unknown> = {
      editorTheme: "sepia",
      countdownSec: 5,
      boothConfig: { mirror: true, maxRounds: 4 },
      framePresetId: "slots-4",
    };
    const merged = mergeRoomSettingsForPatch(existingRaw, {
      framePresetId: "slots-8",
      effectId: "bw",
      readyResetNonce: 2,
      shotSync: { revision: 3, kind: "retake-all", shotCount: 0 },
    });

    // Foreign keys written by other packages remain intact alongside updated ui-shell sync fields.
    expect(merged).toEqual({
      editorTheme: "sepia",
      countdownSec: 5,
      boothConfig: { mirror: true, maxRounds: 4 },
      framePresetId: "slots-8",
      effectId: "bw",
      readyResetNonce: 2,
      shotSync: { revision: 3, kind: "retake-all", shotCount: 0 },
    });
    // Original raw object is not mutated in place.
    expect(existingRaw.framePresetId).toBe("slots-4");

    // RoomLobbyFlow accepts initialRawRoomSettings cleanly in SSR.
    const rawSettingsHtml = renderToStaticMarkup(
      <ToastProvider>
        <RoomLobbyFlow
          roomId="12345678-1234-4234-8234-123456789abc"
          mode="group"
          currentUserId="host-quan"
          initialHostId="host-quan"
          initialRole="host"
          initialStep="capture"
          initialFrameId="slots-8"
          initialRoomSettings={{ framePresetId: "slots-8", effectId: "bw" }}
          initialRawRoomSettings={existingRaw}
        />
      </ToastProvider>,
    );
    expect(rawSettingsHtml).toContain('data-frame-id="slots-8"');
    expect(rawSettingsHtml).toContain('data-effect-id="bw"');
  });

  test("handles hostIdentity override on stale role attributes, monotonic sync merge, and array depth sanitization", () => {
    // Host transferred in DB (`hostIdentity = "new-host"`) while old host still carries stale role="host".
    const transferredParticipants: readonly RoomParticipant[] = [
      { identity: "old-host", attributes: { role: "host" } },
      { identity: "new-host", attributes: { role: "member" } },
      { identity: "member-3", attributes: { role: "member" } },
    ];
    const grid = computeBoothCameraGrid(transferredParticipants, "new-host");
    expect(grid.pattern).toBe("odd-3");
    expect(grid.tiles[0].participant.identity).toBe("new-host");
    expect(grid.tiles[0].isHost).toBe(true);
    expect(grid.tiles[0].isFeaturedHost).toBe(true);
    expect(grid.tiles[0].rowSpan).toBe(2);
    // Only one tile is host; demoted old-host becomes a regular member tile.
    expect(grid.tiles[1].participant.identity).toBe("old-host");
    expect(grid.tiles[1].isHost).toBe(false);
    expect(grid.tiles[2].participant.identity).toBe("member-3");
    expect(grid.tiles[2].isHost).toBe(false);

    // BoothCaptureStep excludes old-host (camera OFF) from capture grid while keeping them in participant list.
    const videoRef = React.createRef<HTMLVideoElement>();
    const transferHtml = renderToStaticMarkup(
      <BoothCaptureStep
        mode="group"
        roomCode="ABCxyz"
        currentIdentity="new-host"
        hostIdentity="new-host"
        participants={transferredParticipants}
        readyByIdentity={{}}
        localReady={false}
        onToggleReady={() => {}}
        isRoomLocked={false}
        onToggleLockRoom={() => {}}
        onKickParticipant={() => {}}
        permissions={resolveRoomPermissions({ userId: "new-host", hostId: "new-host" })}
        activeFrame={getRoomFramePreset("vertical-4")}
        shots={[]}
        activeEffectId="original"
        onSelectEffect={() => {}}
        countdown={null}
        flashActive={false}
        cameraActive
        cameraLoading={false}
        cameraErrorReason={null}
        camEnabledByIdentity={{ "new-host": true, "old-host": false, "member-3": true }}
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
    expect(transferHtml).toContain('data-grid-pattern="1x3"');
    expect(transferHtml).toContain(
      'data-identity="new-host" data-role="host" data-featured-host="false"',
    );
    expect(transferHtml).toContain(
      'data-identity="old-host" data-role="member" data-featured-host="false"',
    );
    const transferMembersHtml = renderToStaticMarkup(
      <BoothMembersDialogBody
        currentIdentity="new-host"
        hostIdentity="new-host"
        participants={transferredParticipants}
        readyByIdentity={{}}
        isTileCameraOn={(id) => id !== "old-host"}
        localReady={false}
        onToggleReady={() => {}}
        isRoomLocked={false}
        onToggleLockRoom={() => {}}
        onKickParticipant={() => {}}
        permissions={resolveRoomPermissions({ userId: "new-host", hostId: "new-host" })}
      />,
    );
    expect(transferMembersHtml).toContain(
      'data-slot="booth-participant-row" data-identity="old-host"',
    );
    expect(transferMembersHtml).toContain("Tắt cam");

    // Monotonic merge never regresses readyResetNonce or shotSync.revision on stale DB reads.
    const currentSync = {
      framePresetId: "slots-4" as const,
      effectId: "bw" as const,
      readyResetNonce: 5,
      shotSync: { revision: 4, kind: "undo-last" as const, shotCount: 2 },
    };
    const staleIncoming = {
      framePresetId: "slots-4" as const,
      effectId: "bw" as const,
      readyResetNonce: 2,
      shotSync: { revision: 1, kind: "undo-last" as const, shotCount: 3 },
    };
    expect(mergeMonotonicRoomSyncSettings(currentSync, staleIncoming)).toEqual(currentSync);

    // Combined frame slot increase (slots-2 -> slots-4) + shotSync with shotCount=2 moves Step 04 back to capture.
    const newerIncoming = {
      framePresetId: "slots-4" as const,
      readyResetNonce: 6,
      shotSync: { revision: 5, kind: "undo-last" as const, shotCount: 2 },
    };
    const mergedNewer = mergeMonotonicRoomSyncSettings(currentSync, newerIncoming);
    expect(mergedNewer.framePresetId).toBe("slots-4");
    expect(mergedNewer.readyResetNonce).toBe(6);
    expect(mergedNewer.shotSync).toEqual({ revision: 5, kind: "undo-last", shotCount: 2 });
    const nextSlots = getRoomFramePreset(mergedNewer.framePresetId).manifest.slots.length;
    expect(resolveStepAfterRemoteShotSync("result", mergedNewer.shotSync!, nextSlots)).toBe(
      "capture",
    );

    // Deep array truncation at depth 16 omits dropped objects without creating null/undefined holes,
    // and strips non-finite numbers.
    let nested: Record<string, unknown> = { arr: ["keep", { tooDeep: true }, 42] };
    for (let depth = 0; depth < 13; depth += 1) {
      nested = { child: nested };
    }
    const sanitizedDeep = sanitizeRoomSettingsRecord({
      badNaN: Number.NaN,
      badInf: Number.POSITIVE_INFINITY,
      okNum: 7,
      root: nested,
    });
    expect(sanitizedDeep.badNaN).toBeUndefined();
    expect(sanitizedDeep.badInf).toBeUndefined();
    expect(sanitizedDeep.okNum).toBe(7);
    let cursor = sanitizedDeep.root as Record<string, unknown>;
    for (let depth = 0; depth < 13; depth += 1) {
      cursor = cursor.child as Record<string, unknown>;
    }
    expect(cursor.arr).toEqual(["keep", 42]);
  });

  test("syncs camera streams (RemoteMediaTrack + camEnabledByIdentity) and keeps equal Booth grid tiles", () => {
    const roomId = "room-cam-sync";
    setMockRoomCamEnabled(roomId, "host-quan", true);
    setMockRoomCamEnabled(roomId, "member-cam-on", true);
    setMockRoomCamEnabled(roomId, "member-cam-off", false);

    expect(getMockRoomMetadata(roomId).camEnabledByIdentity).toEqual({
      "host-quan": true,
      "member-cam-on": true,
      "member-cam-off": false,
    });

    const threePeers: readonly RoomParticipant[] = [
      { identity: "host-quan", attributes: { role: "host" } },
      { identity: "member-cam-on", attributes: { role: "member" } },
      { identity: "member-cam-off", attributes: { role: "member" } },
    ];

    const gridFiltered = filterBoothGridParticipants(
      threePeers,
      "host-quan",
      getMockRoomMetadata(roomId).camEnabledByIdentity,
    );
    expect(gridFiltered.map((p) => p.identity)).toEqual(["host-quan", "member-cam-on"]);

    const equalGrid = computeEqualBoothCameraGrid(threePeers, "host-quan");
    expect(equalGrid.pattern).toBe("1x3");
    expect(equalGrid.tiles).toHaveLength(3);

    const fakeRemoteTrack: RemoteMediaTrack = {
      participantIdentity: "member-cam-on",
      trackId: "trk-member-on",
      track: {} as MediaStreamTrack,
      attach: () => {},
      detach: () => {},
    };
    const videoRef = React.createRef<HTMLVideoElement>();
    const html = renderToStaticMarkup(
      <BoothCaptureStep
        mode="group"
        roomCode="ABCxyz"
        currentIdentity="host-quan"
        hostIdentity="host-quan"
        participants={threePeers}
        readyByIdentity={{}}
        localReady={false}
        onToggleReady={() => {}}
        isRoomLocked={false}
        onToggleLockRoom={() => {}}
        onKickParticipant={() => {}}
        permissions={resolveRoomPermissions({ userId: "host-quan", hostId: "host-quan" })}
        activeFrame={getRoomFramePreset("vertical-4")}
        shots={[]}
        activeEffectId="original"
        onSelectEffect={() => {}}
        countdown={null}
        flashActive={false}
        cameraActive
        cameraLoading={false}
        cameraErrorReason={null}
        camEnabledByIdentity={{ "host-quan": true, "member-cam-on": true, "member-cam-off": false }}
        remoteTracksByIdentity={{ "member-cam-on": fakeRemoteTrack }}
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
    expect(html).toContain('data-slot="booth-remote-video" data-identity="member-cam-on"');
    expect(html).toContain('data-slot="booth-camera-tile" data-identity="member-cam-off"');
    expect(html).toContain("member-cam-off chưa bật camera");
    const camSyncMembersHtml = renderToStaticMarkup(
      <BoothMembersDialogBody
        currentIdentity="host-quan"
        hostIdentity="host-quan"
        participants={threePeers}
        readyByIdentity={{}}
        isTileCameraOn={(id) => id !== "member-cam-off"}
        localReady={false}
        onToggleReady={() => {}}
        isRoomLocked={false}
        onToggleLockRoom={() => {}}
        onKickParticipant={() => {}}
        permissions={resolveRoomPermissions({ userId: "host-quan", hostId: "host-quan" })}
      />,
    );
    expect(camSyncMembersHtml).toContain(
      'data-slot="booth-participant-row" data-identity="member-cam-off"',
    );
    expect(camSyncMembersHtml).toContain("Tắt cam");
    expect(camSyncMembersHtml).toContain("Bật cam");
  });

  test("captureSingleParticipantDataUrl captures ONLY the active turn participant's live video full-frame", () => {
    const drawImage = vi.fn();
    const save = vi.fn();
    const restore = vi.fn();
    const translate = vi.fn();
    const scale = vi.fn();
    const fakeContext = {
      drawImage,
      save,
      restore,
      translate,
      scale,
    } as unknown as CanvasRenderingContext2D;
    const fakeCanvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => fakeContext),
      toDataURL: vi.fn(() => "data:image/jpeg;base64,c2luZ2xlLXNob3Q="),
    } as unknown as HTMLCanvasElement;

    vi.stubGlobal("document", {
      createElement: vi.fn(() => fakeCanvas),
    });

    try {
      const hostVideo = { videoWidth: 1280, videoHeight: 720 } as unknown as HTMLVideoElement;
      const memberVideo = { videoWidth: 1280, videoHeight: 720 } as unknown as HTMLVideoElement;
      const emptyVideo = { videoWidth: 0, videoHeight: 0 } as unknown as HTMLVideoElement;

      const videoMap = new Map<string, HTMLVideoElement>([
        ["host-quan", hostVideo],
        ["member-linh", memberVideo],
        ["member-empty", emptyVideo],
      ]);
      const camMap = {
        "host-quan": true,
        "member-linh": true,
        "member-empty": true,
        "member-off": false,
      };

      // Capturing member-linh draws ONLY memberVideo full-frame (960x540), never hostVideo.
      const shotUrl = captureSingleParticipantDataUrl("member-linh", videoMap, camMap);
      expect(shotUrl).toBe("data:image/jpeg;base64,c2luZ2xlLXNob3Q=");
      expect(drawImage).toHaveBeenCalledTimes(1);
      expect(drawImage.mock.calls[0]?.[0]).toBe(memberVideo);
      expect(drawImage.mock.calls[0]?.slice(5)).toEqual([0, 0, 960, 540]);

      // Self mirror flips canvas horizontally before drawing.
      drawImage.mockClear();
      const selfUrl = captureSingleParticipantDataUrl("host-quan", videoMap, camMap, {
        mirror: true,
      });
      expect(selfUrl).toBe("data:image/jpeg;base64,c2luZ2xlLXNob3Q=");
      expect(translate).toHaveBeenCalledWith(960, 0);
      expect(scale).toHaveBeenCalledWith(-1, 1);
      expect(drawImage.mock.calls[0]?.[0]).toBe(hostVideo);

      // Returns null cleanly when camera is off or video frame has 0 dimensions.
      expect(captureSingleParticipantDataUrl("member-off", videoMap, camMap)).toBeNull();
      expect(captureSingleParticipantDataUrl("member-empty", videoMap, camMap)).toBeNull();
      expect(captureSingleParticipantDataUrl(null, videoMap, camMap)).toBeNull();

      // Active turn helper stops cleanly once all slots are captured.
      expect(
        resolveActiveTurnInfo({
          capturedCount: 1,
          totalSlots: 4,
          slotAssignments: ["host-quan", "member-linh", "host-quan", "member-linh"],
        }),
      ).toEqual({
        slotIndex: 1,
        slotNumber: 2,
        roundNumber: 2,
        totalSlots: 4,
        activeIdentity: "member-linh",
      });
      expect(
        resolveActiveTurnInfo({
          capturedCount: 4,
          totalSlots: 4,
          slotAssignments: ["host-quan", "member-linh", "host-quan", "member-linh"],
        }),
      ).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  test("persists readyByIdentity for late joiners, syncs roomMode for members, and shows camera error only in popup state", () => {
    const roomId = "room-late-ready";
    setMockRoomReady(roomId, "host-quan", true);
    setMockRoomReady(roomId, "member-early", true);
    setMockRoomMode(roomId, "group");

    expect(getMockRoomMetadata(roomId).readyByIdentity).toEqual({
      "host-quan": true,
      "member-early": true,
    });
    expect(getMockRoomMetadata(roomId).roomMode).toBe("group");

    // Newly joined peer detection skips self & previously seen peers.
    const newlyJoined = detectNewlyJoinedParticipantIds(
      new Set(["host-quan", "member-early"]),
      [
        { identity: "host-quan", attributes: { role: "host" } },
        { identity: "member-early", attributes: { role: "member" } },
        { identity: "member-late", attributes: { role: "member" } },
      ],
      "host-quan",
    );
    expect(newlyJoined).toEqual(["member-late"]);

    // readyReset clears persisted readyByIdentity.
    bumpMockRoomReadyReset(roomId);
    expect(getMockRoomMetadata(roomId).readyByIdentity).toEqual({});

    // Member entering room with admittedIdentities displays member role badge and normalizes legacy vertical-4 -> slots-4.
    expect(parseRoomSyncSettings({ roomMode: "group", framePresetId: "vertical-4" })).toEqual({
      roomMode: "group",
      framePresetId: "slots-4",
    });
    const memberSyncedHtml = renderToStaticMarkup(
      <ToastProvider>
        <RoomLobbyFlow
          roomId={roomId}
          mode="solo"
          currentUserId="member-late"
          initialHostId="host-quan"
          initialRole="member"
          initialStep="lobby"
          initialRoomSettings={{
            roomMode: "group",
            targetParticipantCount: 4,
            admittedIdentities: ["host-quan", "member-late"],
            framePresetId: "slots-4",
          }}
        />
      </ToastProvider>,
    );
    expect(memberSyncedHtml).toContain("2/4 người · member");

    // Camera error on BoothCaptureStep opens dialog state without inline permission box.
    const videoRef = React.createRef<HTMLVideoElement>();
    const boothErrHtml = renderToStaticMarkup(
      <BoothCaptureStep
        mode="group"
        roomCode="ABCxyz"
        currentIdentity="host-quan"
        hostIdentity="host-quan"
        participants={SAMPLE_PARTICIPANTS}
        readyByIdentity={{}}
        localReady={false}
        onToggleReady={() => {}}
        isRoomLocked={false}
        onToggleLockRoom={() => {}}
        onKickParticipant={() => {}}
        permissions={resolveRoomPermissions({ userId: "host-quan", hostId: "host-quan" })}
        activeFrame={getRoomFramePreset("slots-4")}
        shots={[]}
        activeEffectId="original"
        onSelectEffect={() => {}}
        countdown={null}
        flashActive={false}
        cameraActive={false}
        cameraLoading={false}
        cameraErrorReason="in-use"
        videoRef={videoRef}
        onToggleCamera={() => {}}
        onRetryCamera={() => {}}
        onDismissCameraError={() => {}}
        onStartAutoCapture={() => {}}
        onStartSingleCapture={() => {}}
        onContinueToResult={() => {}}
        onRetakeAll={() => {}}
        onChangeFrame={() => {}}
      />,
    );
    expect(boothErrHtml).toContain('data-camera-error-dialog="open"');
    expect(boothErrHtml).not.toContain('data-slot="camera-permission-guide"');

    // Step 04 also omits per-slot delete buttons and renders Save/Discard/Finish buttons.
    const hostResultHtml = renderToStaticMarkup(
      <StripResultStep
        mode="group"
        roomCode="ABCxyz"
        activeFrame={getRoomFramePreset("slots-4")}
        shots={SAMPLE_SHOTS}
        activeEffectId="original"
        canStartAnotherSession
        onSaveDraft={() => {}}
        onDiscardStrip={() => {}}
        onStartNextSession={() => {}}
        onFinishToGallery={() => {}}
        onFinishToStudio={() => {}}
      />,
    );
    expect(hostResultHtml).not.toContain('data-slot="strip-delete-slot-button"');
    expect(hostResultHtml).toContain("Lưu để chỉnh sau");
    expect(hostResultHtml).toContain("Xóa / Bỏ qua");
    expect(hostResultHtml).toContain("Kết thúc");
  });

  test("stabilizes remote video track wrappers across snapshots and filters non-video/ended/self tracks", () => {
    const liveTrackA = { id: "vid-a", kind: "video", readyState: "live" } as MediaStreamTrack;
    const liveTrackB = { id: "vid-b", kind: "video", readyState: "live" } as MediaStreamTrack;
    const liveTrackAReplaced = {
      id: "vid-a-2",
      kind: "video",
      readyState: "live",
    } as MediaStreamTrack;
    const endedTrack = { id: "vid-ended", kind: "video", readyState: "ended" } as MediaStreamTrack;
    const audioTrack = { id: "aud-1", kind: "audio", readyState: "live" } as MediaStreamTrack;

    const firstWrapperA: RemoteMediaTrack = {
      participantIdentity: "member-a",
      trackId: "TR_A1",
      track: liveTrackA,
      attach: vi.fn(),
      detach: vi.fn(),
    };
    const firstWrapperB: RemoteMediaTrack = {
      participantIdentity: "member-b",
      trackId: "TR_B1",
      track: liveTrackB,
      attach: vi.fn(),
      detach: vi.fn(),
    };
    const selfWrapper: RemoteMediaTrack = {
      participantIdentity: "host-quan",
      trackId: "TR_SELF",
      track: liveTrackA,
      attach: vi.fn(),
      detach: vi.fn(),
    };
    const audioWrapper: RemoteMediaTrack = {
      participantIdentity: "member-c",
      trackId: "TR_AUD",
      track: audioTrack,
      attach: vi.fn(),
      detach: vi.fn(),
    };
    const endedWrapper: RemoteMediaTrack = {
      participantIdentity: "member-d",
      trackId: "TR_END",
      track: endedTrack,
      attach: vi.fn(),
      detach: vi.fn(),
    };

    const initial = mergeStableRemoteVideoTracks(
      {},
      [firstWrapperA, firstWrapperB, selfWrapper, audioWrapper, endedWrapper],
      "host-quan",
    );
    expect(Object.keys(initial)).toEqual(["member-a", "member-b"]);
    expect(initial["member-a"]).toBe(firstWrapperA);
    expect(initial["member-b"]).toBe(firstWrapperB);

    // Passing brand-new wrapper objects with identical trackId & track returns the exact same map reference.
    const refreshedSame = mergeStableRemoteVideoTracks(
      initial,
      [
        { ...firstWrapperA, attach: vi.fn(), detach: vi.fn() },
        { ...firstWrapperB, attach: vi.fn(), detach: vi.fn() },
      ],
      "host-quan",
    );
    expect(refreshedSame).toBe(initial);
    expect(refreshedSame["member-a"]).toBe(firstWrapperA);
    expect(refreshedSame["member-b"]).toBe(firstWrapperB);

    // Replacing member-a with a new trackId keeps member-b's reference stable while updating member-a.
    const replacedA: RemoteMediaTrack = {
      participantIdentity: "member-a",
      trackId: "TR_A2",
      track: liveTrackAReplaced,
      attach: vi.fn(),
      detach: vi.fn(),
    };
    const afterReplace = mergeStableRemoteVideoTracks(
      refreshedSame,
      [replacedA, { ...firstWrapperB }],
      "host-quan",
    );
    expect(afterReplace).not.toBe(refreshedSame);
    expect(afterReplace["member-a"]).toBe(replacedA);
    expect(afterReplace["member-b"]).toBe(firstWrapperB);

    // Removing member-b prunes it cleanly.
    const afterRemove = mergeStableRemoteVideoTracks(afterReplace, [replacedA], "host-quan");
    expect(Object.keys(afterRemove)).toEqual(["member-a"]);
  });

  test("reconciles remote video attachment without re-attaching unchanged trackId and tolerates detach errors", () => {
    const mediaTrack1 = { id: "m-1", kind: "video", readyState: "live" } as MediaStreamTrack;
    const mediaTrack2 = { id: "m-2", kind: "video", readyState: "live" } as MediaStreamTrack;
    const attach1 = vi.fn();
    const detach1 = vi.fn();
    const attach2 = vi.fn();
    const detach2 = vi.fn(() => {
      throw new Error("already disposed");
    });

    const play = vi.fn(() => Promise.reject(new Error("autoplay blocked")));
    const fakeVideo = { paused: false, play } as unknown as HTMLVideoElement;

    const wrapper1: RemoteMediaTrack = {
      participantIdentity: "member-a",
      trackId: "TR_1",
      track: mediaTrack1,
      attach: attach1,
      detach: detach1,
    };

    const first = syncRemoteVideoAttachment(null, fakeVideo, wrapper1);
    expect(first).not.toBeNull();
    expect(attach1).toHaveBeenCalledExactlyOnceWith(fakeVideo);
    expect(detach1).not.toHaveBeenCalled();
    expect(play).toHaveBeenCalledTimes(1);

    // Brand-new wrapper object with identical trackId & mediaTrack does not detach or re-attach.
    const wrapper1Clone: RemoteMediaTrack = {
      participantIdentity: "member-a",
      trackId: "TR_1",
      track: mediaTrack1,
      attach: vi.fn(),
      detach: vi.fn(),
    };
    const same = syncRemoteVideoAttachment(first, fakeVideo, wrapper1Clone);
    expect(same).toBe(first);
    expect(detach1).not.toHaveBeenCalled();
    expect(wrapper1Clone.attach).not.toHaveBeenCalled();

    // Switching to a new trackId detaches old track and attaches new track.
    const wrapper2: RemoteMediaTrack = {
      participantIdentity: "member-a",
      trackId: "TR_2",
      track: mediaTrack2,
      attach: attach2,
      detach: detach2,
    };
    const swapped = syncRemoteVideoAttachment(same, fakeVideo, wrapper2);
    expect(detach1).toHaveBeenCalledExactlyOnceWith(fakeVideo);
    expect(attach2).toHaveBeenCalledExactlyOnceWith(fakeVideo);
    expect(swapped?.trackId).toBe("TR_2");

    // Unmounting detaches and swallows errors thrown by disposed LiveKit tracks.
    expect(() => syncRemoteVideoAttachment(swapped, null, null)).not.toThrow();
    expect(detach2).toHaveBeenCalledExactlyOnceWith(fakeVideo);
  });

  test("removes all virtual test camera controls from /room/* UI and preserves member StripResultStep when host ends room", () => {
    const videoRef = React.createRef<HTMLVideoElement>();

    // Helper checks for deferred remote result transition & host-ended result preservation.
    expect(
      shouldDeferRemoteResultStep({
        currentStep: "capture",
        nextStep: "result",
        isCountdownActive: true,
      }),
    ).toBe(true);
    expect(
      shouldDeferRemoteResultStep({
        currentStep: "capture",
        nextStep: "result",
        isCountdownActive: false,
      }),
    ).toBe(false);

    expect(
      shouldKeepResultOpenAfterRoomEnd({
        isRoomEnded: true,
        step: "result",
        stripDecision: "pending",
        shotCount: 4,
      }),
    ).toBe(true);
    expect(
      shouldKeepResultOpenAfterRoomEnd({
        isRoomEnded: true,
        step: "result",
        stripDecision: "saved",
        shotCount: 4,
        retainedAfterEnd: true,
      }),
    ).toBe(true);
    expect(
      shouldKeepResultOpenAfterRoomEnd({
        isRoomEnded: true,
        step: "result",
        stripDecision: "saved",
        shotCount: 4,
        retainedAfterEnd: false,
      }),
    ).toBe(false);
    expect(
      shouldKeepResultOpenAfterRoomEnd({
        isRoomEnded: true,
        step: "result",
        stripDecision: "pending",
        shotCount: 0,
      }),
    ).toBe(false);

    // Zero test camera controls or badges anywhere across real /room/* UI screens.
    const waitingHtml = renderToStaticMarkup(
      <WaitingRoomScreen
        roomCode="482 910"
        currentIdentity="member-linh"
        hostIdentity="host-quan"
        onLeaveRoom={() => {}}
      />,
    );
    const lobbyHtml = renderToStaticMarkup(
      <LobbyStep
        roomId="12345678-1234-4234-8234-123456789abc"
        roomCode="482 910"
        currentIdentity="host-quan"
        hostIdentity="host-quan"
        targetParticipantCount={2}
        activeFrame={getRoomFramePreset("slots-4")}
        admittedParticipants={SAMPLE_PARTICIPANTS}
        pendingParticipants={[]}
        readyByIdentity={{}}
        camEnabledByIdentity={{}}
        permissions={resolveRoomPermissions({ userId: "host-quan", hostId: "host-quan" })}
        isRoomLocked={false}
        onToggleLockRoom={() => {}}
        onAcceptPending={() => {}}
        onRejectPending={() => {}}
        onKickParticipant={() => {}}
        maxSessions={null}
        completedSessions={0}
        cameraActive={false}
        cameraLoading={false}
        cameraErrorReason={null}
        videoRef={videoRef}
        onToggleCamera={() => {}}
        onRetryCamera={() => {}}
        micEnabled
        onToggleMic={() => {}}
        localReady={false}
        onToggleReady={() => {}}
        onStartCapture={() => {}}
      />,
    );
    const boothHtml = renderToStaticMarkup(
      <BoothCaptureStep
        mode="group"
        roomCode="482 910"
        currentIdentity="member-linh"
        hostIdentity="host-quan"
        participants={SAMPLE_PARTICIPANTS}
        readyByIdentity={{}}
        localReady={false}
        onToggleReady={() => {}}
        isRoomLocked={false}
        onToggleLockRoom={() => {}}
        onKickParticipant={() => {}}
        permissions={resolveRoomPermissions({ userId: "member-linh", hostId: "host-quan" })}
        activeFrame={getRoomFramePreset("slots-4")}
        shots={[]}
        activeEffectId="original"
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
      />,
    );
    const frameHtml = renderToStaticMarkup(
      <LobbyFrameStep
        selectedFrameId="slots-4"
        onSelectFrame={() => {}}
        permissions={resolveRoomPermissions({ userId: "host-quan", hostId: "host-quan" })}
        cameraActive={false}
        cameraLoading={false}
        cameraErrorReason={null}
        onToggleCamera={() => {}}
        onRetryCamera={() => {}}
        micEnabled
        onToggleMic={() => {}}
        isReady={false}
        onToggleReady={() => {}}
        readyCount={0}
        participantCount={2}
        onProceedToCapture={() => {}}
      />,
    );
    const dialogHtml = renderToStaticMarkup(
      <CameraPermissionDialogBody errorReason="in-use" onRetry={() => {}} onClose={() => {}} />,
    );

    for (const screenHtml of [waitingHtml, lobbyHtml, boothHtml, frameHtml, dialogHtml]) {
      expect(screenHtml).not.toContain("Camera giả lập (Test)");
      expect(screenHtml).not.toContain("Test cam");
      expect(screenHtml).not.toContain("camera-permission-virtual-cam");
      expect(screenHtml).not.toContain("virtual-camera-button");
      expect(screenHtml).not.toContain("virtual-camera-badge");
    }

    // Member arriving on Step 04 with captured shots keeps StripResultStep even when Host ends room.
    const endedMemberWithShotsHtml = renderToStaticMarkup(
      <ToastProvider>
        <RoomLobbyFlow
          roomId="12345678-1234-4234-8234-123456789abc"
          roomPin="482910"
          currentUserId="member-linh"
          initialRole="member"
          initialHostId="host-quan"
          initialRoomStatus="ended"
          initialStep="result"
          initialShots={SAMPLE_SHOTS}
          initialParticipants={SAMPLE_PARTICIPANTS}
          initialRoomSettings={{
            configLocked: true,
            flowStep: "result",
            admittedIdentities: ["host-quan", "member-linh"],
            targetParticipantCount: 2,
          }}
        />
      </ToastProvider>,
    );
    expect(endedMemberWithShotsHtml).toContain('data-slot="room-step-result"');
    expect(endedMemberWithShotsHtml).toContain('data-room-ended-by-host="true"');
    expect(endedMemberWithShotsHtml).toContain('data-slot="result-room-ended-notice"');
    expect(endedMemberWithShotsHtml).toContain('data-slot="result-save-draft-button"');
    expect(endedMemberWithShotsHtml).toContain('data-slot="result-discard-button"');
    expect(endedMemberWithShotsHtml).not.toContain("Phòng chụp này đã đóng");

    // Member in ended room WITHOUT shots sees closed-room EmptyState directly.
    const endedMemberNoShotsHtml = renderToStaticMarkup(
      <ToastProvider>
        <RoomLobbyFlow
          roomId="12345678-1234-4234-8234-123456789abc"
          roomPin="482910"
          currentUserId="member-linh"
          initialRole="member"
          initialHostId="host-quan"
          initialRoomStatus="ended"
          initialStep="lobby"
          initialShots={[]}
        />
      </ToastProvider>,
    );
    expect(endedMemberNoShotsHtml).toContain("Phòng chụp này đã đóng");
    expect(endedMemberNoShotsHtml).not.toContain('data-slot="room-step-result"');
  });
});
