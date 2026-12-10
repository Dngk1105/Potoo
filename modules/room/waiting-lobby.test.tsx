import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, test } from "vitest";
import type { RoomParticipant } from "@/core/contracts";
import { ToastProvider } from "@/core/ui";
import {
  HOST_ROOM_FLOW_STEPS,
  LobbyShareDialogBody,
  LobbyStep,
  MAX_ROOM_PARTICIPANTS,
  MEMBER_ROOM_FLOW_STEPS,
  ROOM_FLOW_STEPS,
  ROOM_FRAME_PRESETS,
  RoomConfigStep,
  RoomLobbyFlow,
  StripResultStep,
  WaitingRoomScreen,
  admitMockRoomParticipant,
  buildCameraStreamConstraints,
  canAdmitMoreParticipants,
  canHostStartFromLobby,
  canStartNextSession,
  canTransitionOneWayStep,
  encodeQrMatrix,
  getAllowedFramePresets,
  getAssignedSlotsForIdentity,
  getMockRoomMetadata,
  getOppositeCameraFacingMode,
  getRemainingSessions,
  getRoomFramePreset,
  getRoundCountForFrame,
  isFacingModeUnsupportedError,
  isFrameAllowedForParticipantCount,
  isParticipantAdmitted,
  isStepBackward,
  mergeMonotonicRoomSyncSettings,
  mergeRoomSettingsForPatch,
  normalizeFrameLayoutKind,
  normalizeRoomFlowStep,
  normalizeTargetParticipantCount,
  parseRoomSyncSettings,
  partitionRoomParticipants,
  qrMatrixToSvgPath,
  resetMockRoomStore,
  resolveAuthoritativeFlowStep,
  resolveRoomPermissions,
  resolveSlotAssignments,
  resolveStreamTrackFacingMode,
  resolveValidFrameForParticipantCount,
  setMockRoomCompletedSessions,
  setMockRoomConfigLocked,
  setMockRoomFlowStep,
  setMockRoomMaxSessions,
  setMockRoomSlotAssignments,
  setMockRoomTargetParticipantCount,
} from "./index";

afterEach(() => {
  resetMockRoomStore();
});

const FOUR_PARTICIPANTS: readonly RoomParticipant[] = [
  { identity: "host-quan", attributes: { role: "host" } },
  { identity: "member-linh", attributes: { role: "member" } },
  { identity: "member-minh", attributes: { role: "member" } },
  { identity: "member-an", attributes: { role: "member" } },
];

describe("One-way flow state machine, Waiting Room camera/mic/flip-cam, and admission cap", () => {
  test("enforces one-way step progression (host & member) and monotonic configLocked", () => {
    expect(HOST_ROOM_FLOW_STEPS.map((s) => `${s.number} ${s.label}`)).toEqual([
      "01 Cấu hình",
      "02 Lobby",
      "03 Chụp ảnh",
      "04 Kết thúc",
    ]);
    expect(MEMBER_ROOM_FLOW_STEPS.map((s) => `${s.number} ${s.label}`)).toEqual([
      "01 Phòng chờ",
      "02 Lobby",
      "03 Chụp ảnh",
      "04 Kết thúc",
    ]);
    expect(ROOM_FLOW_STEPS).toEqual(HOST_ROOM_FLOW_STEPS);

    // Legacy normalization.
    expect(normalizeRoomFlowStep("frame")).toBe("config");
    expect(normalizeRoomFlowStep("download")).toBe("result");
    expect(normalizeRoomFlowStep("unknown", "config")).toBe("config");

    // Strictly forward transitions only; result -> capture allowed ONLY on explicit next session.
    expect(canTransitionOneWayStep("config", "lobby")).toBe(true);
    expect(canTransitionOneWayStep("lobby", "capture")).toBe(true);
    expect(canTransitionOneWayStep("capture", "result")).toBe(true);
    expect(canTransitionOneWayStep("lobby", "config")).toBe(false);
    expect(canTransitionOneWayStep("capture", "lobby")).toBe(false);
    expect(canTransitionOneWayStep("capture", "config")).toBe(false);
    expect(canTransitionOneWayStep("result", "lobby")).toBe(false);
    expect(canTransitionOneWayStep("result", "config")).toBe(false);
    expect(canTransitionOneWayStep("result", "capture")).toBe(false);
    expect(canTransitionOneWayStep("result", "capture", { isNextSession: true })).toBe(true);

    expect(isStepBackward("lobby", "config")).toBe(true);
    expect(isStepBackward("capture", "lobby")).toBe(true);
    expect(isStepBackward("config", "lobby")).toBe(false);

    // Monotonic merge never regresses flowStep back to config once configLocked is true.
    const locked = mergeMonotonicRoomSyncSettings(
      { flowStep: "lobby", configLocked: true, targetParticipantCount: 3 },
      { flowStep: "config", configLocked: false },
    );
    expect(locked.configLocked).toBe(true);
    expect(locked.flowStep).toBe("lobby");
    expect(locked.targetParticipantCount).toBe(3);

    // Monotonic merge blocks stale snapshots regressing capture/result -> lobby or result -> capture without a newer retake-all.
    expect(
      mergeMonotonicRoomSyncSettings(
        { flowStep: "capture", configLocked: true },
        { flowStep: "lobby", configLocked: true },
      ).flowStep,
    ).toBe("capture");
    expect(
      mergeMonotonicRoomSyncSettings(
        {
          flowStep: "result",
          configLocked: true,
          shotSync: { revision: 1, kind: "undo-last", shotCount: 2 },
        },
        { flowStep: "capture", configLocked: true, effectId: "bw" },
      ).flowStep,
    ).toBe("result");
    expect(
      mergeMonotonicRoomSyncSettings(
        {
          flowStep: "result",
          configLocked: true,
          shotSync: { revision: 1, kind: "undo-last", shotCount: 2 },
        },
        {
          flowStep: "capture",
          configLocked: true,
          shotSync: { revision: 2, kind: "retake-all", shotCount: 0 },
        },
      ).flowStep,
    ).toBe("capture");

    // Authoritative step resolution prevents URL reload regressions and blocks member from host config.
    expect(
      resolveAuthoritativeFlowStep({
        role: "host",
        syncedFlowStep: "capture",
        configLocked: true,
        requestedStep: "lobby",
      }),
    ).toBe("capture");
    expect(
      resolveAuthoritativeFlowStep({
        role: "host",
        syncedFlowStep: "config",
        configLocked: false,
        requestedStep: "capture",
      }),
    ).toBe("config");
    expect(
      resolveAuthoritativeFlowStep({
        role: "member",
        syncedFlowStep: "config",
        configLocked: false,
        requestedStep: "config",
      }),
    ).toBe("lobby");
    expect(
      resolveAuthoritativeFlowStep({
        role: "member",
        syncedFlowStep: "result",
        configLocked: true,
        requestedStep: "lobby",
      }),
    ).toBe("result");
  });

  test("never renders host RoomConfigStep for an admitted member even when URL or settings say config", () => {
    const memberConfigAttemptHtml = renderToStaticMarkup(
      <ToastProvider>
        <RoomLobbyFlow
          roomId="room-member-no-config"
          roomPin="482910"
          currentUserId="member-linh"
          initialRole="member"
          initialHostId="host-quan"
          initialStep="config"
          initialParticipants={FOUR_PARTICIPANTS.slice(0, 2)}
          initialRoomSettings={{
            flowStep: "config",
            configLocked: false,
            admittedIdentities: ["host-quan", "member-linh"],
            targetParticipantCount: 2,
          }}
          adapterConfig={{ realtime: "mock", media: "mock" }}
        />
      </ToastProvider>,
    );
    expect(memberConfigAttemptHtml).not.toContain('data-slot="room-step-config"');
    expect(memberConfigAttemptHtml).toContain('data-slot="room-step-lobby"');
  });

  test("partitions participants up to configured x targetParticipantCount and gates host start strictly on exact x + all Ready", () => {
    expect(MAX_ROOM_PARTICIPANTS).toBe(4);
    expect(normalizeTargetParticipantCount(0)).toBe(1);
    expect(normalizeTargetParticipantCount(99)).toBe(4);
    expect(normalizeTargetParticipantCount(3)).toBe(3);

    expect(isParticipantAdmitted("host-quan", "host-quan", [])).toBe(true);
    expect(isParticipantAdmitted("member-linh", "host-quan", [])).toBe(false);
    expect(isParticipantAdmitted("member-linh", "host-quan", ["member-linh"])).toBe(true);

    // Capped at configured targetParticipantCount = 2 -> host + member-linh admitted, others stay pending.
    const cappedAtTwo = partitionRoomParticipants(
      FOUR_PARTICIPANTS,
      "host-quan",
      ["member-linh", "member-minh"],
      2,
    );
    expect(cappedAtTwo.admitted.map((p) => p.identity)).toEqual(["host-quan", "member-linh"]);
    expect(cappedAtTwo.pending.map((p) => p.identity)).toEqual(["member-minh", "member-an"]);

    expect(canAdmitMoreParticipants(1, 2)).toBe(true);
    expect(canAdmitMoreParticipants(2, 2)).toBe(false);
    expect(canAdmitMoreParticipants(3, 4)).toBe(true);
    expect(canAdmitMoreParticipants(4, 4)).toBe(false);

    // Start gate requires exact x participants AND all Ready.
    expect(
      canHostStartFromLobby({
        canManageRoom: true,
        admittedCount: 2,
        targetParticipantCount: 3,
        readyCount: 2,
        allAdmittedReady: true,
      }),
    ).toBe(false);
    expect(
      canHostStartFromLobby({
        canManageRoom: true,
        admittedCount: 3,
        targetParticipantCount: 3,
        readyCount: 2,
        allAdmittedReady: false,
      }),
    ).toBe(false);
    expect(
      canHostStartFromLobby({
        canManageRoom: false,
        admittedCount: 3,
        targetParticipantCount: 3,
        readyCount: 3,
        allAdmittedReady: true,
      }),
    ).toBe(false);
    expect(
      canHostStartFromLobby({
        canManageRoom: true,
        admittedCount: 3,
        targetParticipantCount: 3,
        readyCount: 3,
        allAdmittedReady: true,
      }),
    ).toBe(true);
  });

  test("builds front/rear camera constraints with single-camera fallback error detection", () => {
    expect(getOppositeCameraFacingMode("user")).toBe("environment");
    expect(getOppositeCameraFacingMode("environment")).toBe("user");

    expect(buildCameraStreamConstraints("user")).toEqual({
      video: {
        width: { ideal: 640 },
        height: { ideal: 360 },
        frameRate: { ideal: 24 },
        facingMode: { ideal: "user" },
      },
      audio: false,
    });
    expect(buildCameraStreamConstraints("environment", { exact: true })).toEqual({
      video: {
        width: { ideal: 640 },
        height: { ideal: 360 },
        frameRate: { ideal: 24 },
        facingMode: { exact: "environment" },
      },
      audio: false,
    });
    expect(buildCameraStreamConstraints("user", { fallback: true })).toEqual({
      video: {
        width: { ideal: 640 },
        height: { ideal: 360 },
        frameRate: { ideal: 24 },
      },
      audio: false,
    });

    expect(isFacingModeUnsupportedError({ name: "OverconstrainedError" })).toBe(true);
    expect(isFacingModeUnsupportedError({ name: "NotFoundError" })).toBe(true);
    expect(
      isFacingModeUnsupportedError(new Error("wrap", { cause: { name: "OverconstrainedError" } })),
    ).toBe(true);
    expect(isFacingModeUnsupportedError({ name: "NotAllowedError" })).toBe(false);

    // Track facingMode reconciliation handles real getSettings(), missing values, and throwing getters.
    expect(
      resolveStreamTrackFacingMode(
        { getSettings: () => ({ facingMode: "user" }) } as unknown as MediaStreamTrack,
        "environment",
      ),
    ).toBe("user");
    expect(
      resolveStreamTrackFacingMode(
        { getSettings: () => ({ facingMode: "environment" }) } as unknown as MediaStreamTrack,
        "user",
      ),
    ).toBe("environment");
    expect(
      resolveStreamTrackFacingMode(
        { getSettings: () => ({}) } as unknown as MediaStreamTrack,
        "environment",
      ),
    ).toBe("environment");
    expect(
      resolveStreamTrackFacingMode(
        {
          getSettings: () => {
            throw new Error("unsupported");
          },
        } as unknown as MediaStreamTrack,
        "user",
      ),
    ).toBe("user");
  });

  test("renders WaitingRoomScreen with top sticky StepBar, video preview, cam/mic toggle, and front/rear camera flip", () => {
    const html = renderToStaticMarkup(
      <ToastProvider>
        <RoomLobbyFlow
          roomId="room-waiting-1"
          roomPin="482910"
          currentUserId="member-linh"
          initialRole="member"
          initialHostId="host-quan"
          initialParticipants={FOUR_PARTICIPANTS.slice(0, 2)}
          initialRoomSettings={{ admittedIdentities: ["host-quan"], targetParticipantCount: 2 }}
          adapterConfig={{ realtime: "mock", media: "mock" }}
        />
      </ToastProvider>,
    );

    expect(html).toContain('data-slot="step-bar"');
    expect(html).toContain('data-one-way="true"');
    expect(html).toContain('data-step-id="waiting" data-state="active"');
    expect(html).toContain('data-slot="room-waiting-screen"');
    expect(html).toContain('data-facing-mode="user"');
    expect(html).toContain('data-slot="waiting-local-video"');
    expect(html).toContain('data-slot="waiting-camera-toggle"');
    expect(html).toContain('data-slot="waiting-mic-toggle"');
    expect(html).toContain('data-slot="waiting-switch-camera"');
    expect(html).toContain("Đổi cam sau");
    expect(html).toContain("Đang chờ host duyệt vào phòng");
    expect(html).toContain("482 910");
    expect(html).toContain('data-slot="waiting-leave-room-button"');
    expect(html).not.toContain('data-slot="room-step-lobby"');
    expect(html).not.toContain('data-slot="room-step-config"');
    expect(html).not.toContain('data-slot="room-step-capture"');
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);

    // Rear camera mode removes mirror transform and switches button label to "Đổi cam trước".
    const rearHtml = renderToStaticMarkup(
      <WaitingRoomScreen
        roomCode="999 000"
        currentIdentity="member-an"
        hostIdentity="host-quan"
        cameraActive
        cameraFacingMode="environment"
        onToggleCamera={() => {}}
        onToggleMic={() => {}}
        onSwitchCamera={() => {}}
        onLeaveRoom={() => {}}
      />,
    );
    expect(rearHtml).toContain('data-facing-mode="environment"');
    expect(rearHtml).toContain("Cam sau");
    expect(rearHtml).toContain("Đổi cam trước");
    expect(rearHtml).not.toContain("-scale-x-100");
    expect(rearHtml).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});

describe("Host Config Step (1-4 people, 2/3/4/6/8 frames, session limit) and 3-column Lobby", () => {
  test("renders RoomConfigStep with 1..4 count selector, slot % x === 0 filtering, session limit, and NO share block", () => {
    expect(ROOM_FRAME_PRESETS.map((p) => p.manifest.slots.length)).toEqual([2, 3, 4, 6, 8]);
    for (const preset of ROOM_FRAME_PRESETS) {
      expect(getRoundCountForFrame(preset)).toBe(preset.manifest.slots.length);
    }
    expect(normalizeFrameLayoutKind("duo-2")).toBe("slots-2");
    expect(normalizeFrameLayoutKind("vertical-3")).toBe("slots-3");
    expect(normalizeFrameLayoutKind("vertical-4")).toBe("slots-4");
    expect(normalizeFrameLayoutKind("grid-2x2")).toBe("slots-4");

    expect(getAllowedFramePresets(1).map((p) => p.manifest.slots.length)).toEqual([2, 3, 4, 6, 8]);
    expect(getAllowedFramePresets(2).map((p) => p.manifest.slots.length)).toEqual([2, 4, 6, 8]);
    expect(getAllowedFramePresets(3).map((p) => p.manifest.slots.length)).toEqual([3, 6]);
    expect(getAllowedFramePresets(4).map((p) => p.manifest.slots.length)).toEqual([4, 8]);
    expect(isFrameAllowedForParticipantCount(3, 2)).toBe(false);
    expect(isFrameAllowedForParticipantCount(6, 3)).toBe(true);
    expect(resolveValidFrameForParticipantCount("slots-4", 3).id).toBe("slots-3");
    expect(resolveValidFrameForParticipantCount("slots-3", 4).id).toBe("slots-4");

    const html = renderToStaticMarkup(
      <RoomConfigStep
        targetParticipantCount={3}
        onChangeTargetParticipantCount={() => {}}
        selectedFrameId="slots-6"
        onSelectFrame={() => {}}
        maxSessions={2}
        onChangeMaxSessions={() => {}}
        onConfirmConfig={() => {}}
      />,
    );

    expect(html).toContain('data-slot="room-step-config"');
    expect(html).toContain('data-slot="config-participant-count-option" data-count="1"');
    expect(html).toContain('data-slot="config-participant-count-option" data-count="2"');
    expect(html).toContain(
      'data-slot="config-participant-count-option" data-count="3" data-selected="true"',
    );
    expect(html).toContain('data-slot="config-participant-count-option" data-count="4"');
    expect(html).toContain('data-frame-id="slots-2" data-slot-count="2" data-allowed="false"');
    expect(html).toContain('data-frame-id="slots-3" data-slot-count="3" data-allowed="true"');
    expect(html).toContain('data-frame-id="slots-4" data-slot-count="4" data-allowed="false"');
    expect(html).toContain('data-frame-id="slots-6" data-slot-count="6" data-allowed="true"');
    expect(html).toContain('data-frame-id="slots-8" data-slot-count="8" data-allowed="false"');
    expect(html).toContain('data-slot="config-max-sessions-group"');
    expect(html).toContain('data-slot="config-custom-max-sessions-input"');
    expect(html).toContain('data-slot="config-confirm-button"');
    expect(html).toContain("Xác nhận cấu hình &amp; Mở Lobby");
    // No room sharing / PIN / QR allowed in Config step.
    expect(html).not.toContain('data-slot="room-qr-svg"');
    expect(html).not.toContain('data-slot="lobby-share-card"');
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  test("renders 3-column #scr-lobby-d LobbyStep with appbar quick share/QR, per-slot preview & host assignee selector, Mọi người slots, bottom media dock, and Start gate", () => {
    const videoRef = React.createRef<HTMLVideoElement>();
    const frame4 = getRoomFramePreset("slots-4");

    // Verify round-robin auto-assignment and valid host custom overrides.
    expect(resolveSlotAssignments(FOUR_PARTICIPANTS.slice(0, 2), 4, null)).toEqual([
      "host-quan",
      "member-linh",
      "host-quan",
      "member-linh",
    ]);
    expect(resolveSlotAssignments(FOUR_PARTICIPANTS.slice(0, 3), 6, null)).toEqual([
      "host-quan",
      "member-linh",
      "member-minh",
      "host-quan",
      "member-linh",
      "member-minh",
    ]);
    // Preserves valid host edits and replaces departed/invalid identities cleanly.
    expect(
      resolveSlotAssignments(FOUR_PARTICIPANTS.slice(0, 2), 4, [
        "member-linh",
        "member-linh",
        "departed-user",
        "host-quan",
      ]),
    ).toEqual(["member-linh", "member-linh", "host-quan", "host-quan"]);
    expect(
      getAssignedSlotsForIdentity(
        ["host-quan", "member-linh", "host-quan", "member-linh"],
        "host-quan",
      ),
    ).toEqual([1, 3]);

    // Case 1: Host configured 2 people, 2/2 admitted, 1/2 Ready -> 3 columns visible inline, host can reassign slots, Start disabled.
    const hostNotReadyHtml = renderToStaticMarkup(
      <LobbyStep
        roomId="12345678-1234-4234-8234-123456789abc"
        roomCode="482 910"
        roomPin="482910"
        currentIdentity="host-quan"
        hostIdentity="host-quan"
        targetParticipantCount={2}
        activeFrame={frame4}
        admittedParticipants={FOUR_PARTICIPANTS.slice(0, 2)}
        pendingParticipants={FOUR_PARTICIPANTS.slice(2, 3)}
        readyByIdentity={{ "host-quan": true, "member-linh": false }}
        camEnabledByIdentity={{ "host-quan": true, "member-linh": false }}
        slotAssignments={["host-quan", "member-linh", "member-linh", "host-quan"]}
        onAssignSlot={() => {}}
        permissions={resolveRoomPermissions({ userId: "host-quan", hostId: "host-quan" })}
        isRoomLocked={false}
        onToggleLockRoom={() => {}}
        onAcceptPending={() => {}}
        onRejectPending={() => {}}
        onKickParticipant={() => {}}
        maxSessions={3}
        completedSessions={0}
        cameraActive={false}
        cameraLoading={false}
        cameraFacingMode="user"
        cameraErrorReason={null}
        videoRef={videoRef}
        onToggleCamera={() => {}}
        onSwitchCamera={() => {}}
        onRetryCamera={() => {}}
        micEnabled
        onToggleMic={() => {}}
        localReady
        onToggleReady={() => {}}
        onStartCapture={() => {}}
        onLeaveRoom={() => {}}
      />,
    );

    // Appbar with room title, PIN badge, Quick Share, QR button, pending count badge, and Leave button.
    expect(hostNotReadyHtml).toContain('data-slot="lobby-appbar"');
    expect(hostNotReadyHtml).toContain("Room của host-quan");
    expect(hostNotReadyHtml).toContain('data-slot="lobby-appbar-pin"');
    expect(hostNotReadyHtml).toContain("PIN 482 910");
    expect(hostNotReadyHtml).toContain('data-slot="lobby-quick-share-button"');
    expect(hostNotReadyHtml).toContain("Chia sẻ");
    expect(hostNotReadyHtml).toContain('data-slot="lobby-open-qr-dialog-button"');
    expect(hostNotReadyHtml).toContain("Mã QR");
    expect(hostNotReadyHtml).toContain('data-slot="lobby-leave-room-button"');
    expect(hostNotReadyHtml).toContain('data-slot="lobby-pending-count-badge"');
    expect(hostNotReadyHtml).toContain("+1 chờ duyệt");

    // 3-column #scr-lobby-d body + bottom media dock.
    expect(hostNotReadyHtml).toContain('data-slot="lobby-3col-grid"');
    expect(hostNotReadyHtml).toContain('data-slot="lobby-members-column"');
    expect(hostNotReadyHtml).toContain('data-slot="lobby-strip-preview-card"');
    expect(hostNotReadyHtml).toContain('data-slot="lobby-readiness-card"');
    expect(hostNotReadyHtml).toContain('data-slot="lobby-media-dock"');
    expect(hostNotReadyHtml).toContain('data-slot="lobby-admitted-list-card"');
    expect(hostNotReadyHtml).toContain('data-slot="host-waiting-queue"');
    expect(hostNotReadyHtml).toContain("member-minh");
    const inlineAcceptBtnTag =
      hostNotReadyHtml.match(/<button\b[^>]*data-slot="waiting-accept-button"[^>]*>/)?.[0] ?? "";
    expect(inlineAcceptBtnTag).not.toBe("");
    expect(inlineAcceptBtnTag).toContain('disabled=""');

    // Center Strip xem trước renders 4 slot cards with assigned identity and host <select>.
    expect(hostNotReadyHtml).toContain('data-slot="lobby-slot-preview-grid"');
    expect(hostNotReadyHtml).toContain(
      'data-slot="lobby-slot-card" data-slot-index="0" data-assigned-identity="host-quan"',
    );
    expect(hostNotReadyHtml).toContain(
      'data-slot="lobby-slot-card" data-slot-index="1" data-assigned-identity="member-linh"',
    );
    expect(hostNotReadyHtml).toContain(
      'data-slot="lobby-slot-card" data-slot-index="2" data-assigned-identity="member-linh"',
    );
    expect(hostNotReadyHtml).toContain("Slot 1 · host-quan");
    expect(hostNotReadyHtml).toContain("Slot 3 · member-linh");
    expect(hostNotReadyHtml).toContain('data-slot="lobby-slot-assignee-select"');
    expect(hostNotReadyHtml).toContain('data-slot="lobby-participant-slots-badge"');
    expect(hostNotReadyHtml).toContain("Slot 1, 4");
    expect(hostNotReadyHtml).toContain("Slot 2, 3");

    expect(hostNotReadyHtml).toContain('data-slot="lobby-summary-count"');
    expect(hostNotReadyHtml).toContain('data-slot="lobby-summary-frame"');
    expect(hostNotReadyHtml).toContain('data-slot="lobby-summary-sessions"');
    expect(hostNotReadyHtml).toContain('data-slot="lobby-switch-camera"');
    // Start Capture button MUST be disabled when 1/2 Ready.
    const disabledStartBtnTag =
      hostNotReadyHtml.match(/<button\b[^>]*data-slot="lobby-start-capture-button"[^>]*>/)?.[0] ??
      "";
    expect(disabledStartBtnTag).not.toBe("");
    expect(disabledStartBtnTag).toContain('disabled=""');
    expect(hostNotReadyHtml).toContain('data-slot="lobby-start-gate-reason"');
    expect(hostNotReadyHtml).not.toMatch(/#[0-9a-fA-F]{3,8}/);

    // Case 2: Exact 2/2 admitted AND 2/2 Ready -> Start Capture button is enabled!
    const hostAllReadyHtml = renderToStaticMarkup(
      <LobbyStep
        roomId="12345678-1234-4234-8234-123456789abc"
        roomCode="482 910"
        roomPin="482910"
        currentIdentity="host-quan"
        hostIdentity="host-quan"
        targetParticipantCount={2}
        activeFrame={frame4}
        admittedParticipants={FOUR_PARTICIPANTS.slice(0, 2)}
        pendingParticipants={[]}
        readyByIdentity={{ "host-quan": true, "member-linh": true }}
        camEnabledByIdentity={{ "host-quan": true, "member-linh": true }}
        permissions={resolveRoomPermissions({ userId: "host-quan", hostId: "host-quan" })}
        isRoomLocked={false}
        onToggleLockRoom={() => {}}
        onAcceptPending={() => {}}
        onRejectPending={() => {}}
        onKickParticipant={() => {}}
        maxSessions={3}
        completedSessions={0}
        cameraActive
        cameraLoading={false}
        cameraFacingMode="user"
        cameraErrorReason={null}
        videoRef={videoRef}
        onToggleCamera={() => {}}
        onSwitchCamera={() => {}}
        onRetryCamera={() => {}}
        micEnabled
        onToggleMic={() => {}}
        localReady
        onToggleReady={() => {}}
        onStartCapture={() => {}}
      />,
    );
    const startBtnTag =
      hostAllReadyHtml.match(/<button\b[^>]*data-slot="lobby-start-capture-button"[^>]*>/)?.[0] ??
      "";
    expect(startBtnTag).not.toBe("");
    expect(startBtnTag).not.toContain('disabled=""');
    expect(hostAllReadyHtml).toContain('data-slot="lobby-start-ready-note"');

    // Case 3: Member view keeps 3-column Lobby read-only (no slot selector, no waiting queue, no Kick/Lock/Start).
    const memberHtml = renderToStaticMarkup(
      <LobbyStep
        roomId="12345678-1234-4234-8234-123456789abc"
        roomCode="482 910"
        roomPin="482910"
        currentIdentity="member-linh"
        hostIdentity="host-quan"
        targetParticipantCount={2}
        activeFrame={frame4}
        admittedParticipants={FOUR_PARTICIPANTS.slice(0, 2)}
        pendingParticipants={FOUR_PARTICIPANTS.slice(2, 3)}
        readyByIdentity={{ "host-quan": true, "member-linh": true }}
        camEnabledByIdentity={{ "host-quan": true, "member-linh": false }}
        permissions={resolveRoomPermissions({ userId: "member-linh", hostId: "host-quan" })}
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
        onSwitchCamera={() => {}}
        onRetryCamera={() => {}}
        micEnabled
        onToggleMic={() => {}}
        localReady
        onToggleReady={() => {}}
        onStartCapture={() => {}}
      />,
    );
    expect(memberHtml).toContain('data-slot="lobby-3col-grid"');
    expect(memberHtml).not.toContain('data-slot="lobby-pending-count-badge"');
    expect(memberHtml).not.toContain('data-slot="lobby-start-capture-button"');
    expect(memberHtml).not.toContain('data-slot="lobby-slot-assignee-select"');
    expect(memberHtml).not.toContain('data-slot="host-waiting-queue"');
    expect(memberHtml).not.toContain('data-slot="room-kick-button"');
    expect(memberHtml).not.toContain('data-slot="room-lock-button"');
    expect(memberHtml).toContain('data-slot="lobby-slot-readonly-assignee"');
    expect(memberHtml).toContain('data-slot="lobby-member-wait-capture-hint"');
    expect(memberHtml).toContain('data-slot="lobby-ready-button"');

    // Verify QR Dialog body encodes active deployment origin in RoomQrCode with high-contrast white/black tokens.
    const customOrigin = "https://staging-potoo.example.com";
    const expectedInviteUrl = `${customOrigin}/room?roomId=12345678-1234-4234-8234-123456789abc`;
    const expectedQrPath = qrMatrixToSvgPath(encodeQrMatrix(expectedInviteUrl), 4);
    const shareDialogHtml = renderToStaticMarkup(
      <LobbyShareDialogBody
        roomCode="482 910"
        inviteUrl={expectedInviteUrl}
        copiedPin={false}
        copiedLink={false}
        onCopyPin={() => {}}
        onCopyLink={() => {}}
      />,
    );
    expect(shareDialogHtml).toContain('data-slot="lobby-share-card"');
    expect(shareDialogHtml).toContain('data-slot="lobby-share-pin"');
    expect(shareDialogHtml).toContain("482 910");
    expect(shareDialogHtml).toContain('data-slot="lobby-copy-pin-button"');
    expect(shareDialogHtml).toContain('data-slot="lobby-copy-link-button"');
    expect(shareDialogHtml).toContain('data-slot="room-qr-frame"');
    expect(shareDialogHtml).toContain("bg-qr-surface");
    expect(shareDialogHtml).toContain("text-qr-ink");
    expect(shareDialogHtml).toContain(`d="${expectedQrPath}"`);
  });

  test("persists targetParticipantCount, configLocked, admittedIdentities, slotAssignments, flowStep, and session caps across sync & mock store", () => {
    const parsed = parseRoomSyncSettings({
      flowStep: "lobby",
      targetParticipantCount: 3,
      configLocked: true,
      admittedIdentities: ["host-quan", "member-linh", "member-linh"],
      maxSessions: 3,
      completedSessions: 1,
      framePresetId: "slots-6",
      slotAssignments: ["member-linh", "host-quan", "member-linh", "host-quan"],
    });
    expect(parsed).toEqual({
      flowStep: "lobby",
      targetParticipantCount: 3,
      configLocked: true,
      admittedIdentities: ["host-quan", "member-linh"],
      maxSessions: 3,
      completedSessions: 1,
      framePresetId: "slots-6",
      slotAssignments: ["member-linh", "host-quan", "member-linh", "host-quan"],
    });

    const patched = mergeRoomSettingsForPatch({ externalKey: "keep" }, parsed);
    expect(patched.externalKey).toBe("keep");
    expect(patched.targetParticipantCount).toBe(3);
    expect(patched.configLocked).toBe(true);
    expect(patched.admittedIdentities).toEqual(["host-quan", "member-linh"]);
    expect(patched.slotAssignments).toEqual([
      "member-linh",
      "host-quan",
      "member-linh",
      "host-quan",
    ]);
    expect(patched.maxSessions).toBe(3);

    const merged = mergeMonotonicRoomSyncSettings(
      { slotAssignments: ["host-quan", "member-linh"] },
      { slotAssignments: ["member-linh", "host-quan"] },
    );
    expect(merged.slotAssignments).toEqual(["member-linh", "host-quan"]);

    admitMockRoomParticipant("room-sync-meta", "member-linh");
    setMockRoomFlowStep("room-sync-meta", "capture");
    setMockRoomTargetParticipantCount("room-sync-meta", 3);
    setMockRoomConfigLocked("room-sync-meta", true);
    setMockRoomMaxSessions("room-sync-meta", 2);
    setMockRoomCompletedSessions("room-sync-meta", 1);
    setMockRoomSlotAssignments("room-sync-meta", ["member-linh", "host-quan"]);
    const meta = getMockRoomMetadata("room-sync-meta");
    expect(meta.admittedIdentities).toEqual(["member-linh"]);
    expect(meta.flowStep).toBe("capture");
    expect(meta.targetParticipantCount).toBe(3);
    expect(meta.configLocked).toBe(true);
    expect(meta.maxSessions).toBe(2);
    expect(meta.completedSessions).toBe(1);
    expect(meta.slotAssignments).toEqual(["member-linh", "host-quan"]);
  });
});

describe("Session result step: Save draft, Discard, Unsaved Finish warning, Session cap, and Finish", () => {
  test("computes session limits, marks unsaved finish confirmation when pending, and locks Next Session at cap", () => {
    expect(canStartNextSession(0, null)).toBe(true);
    expect(getRemainingSessions(2, null)).toBeNull();
    expect(canStartNextSession(1, 2)).toBe(true);
    expect(getRemainingSessions(1, 2)).toBe(1);
    expect(canStartNextSession(2, 2)).toBe(false);
    expect(getRemainingSessions(2, 2)).toBe(0);

    const frame = getRoomFramePreset("slots-4");

    // Pending decision -> unsaved finish confirmation required.
    const pendingHtml = renderToStaticMarkup(
      <StripResultStep
        roomCode="482 910"
        activeFrame={frame}
        shots={[]}
        activeEffectId="original"
        canStartAnotherSession
        completedSessions={1}
        maxSessions={3}
        stripDecision="pending"
        onSaveDraft={() => {}}
        onDiscardStrip={() => {}}
        onStartNextSession={() => {}}
        onFinishToGallery={() => {}}
        onFinishToStudio={() => {}}
      />,
    );
    expect(pendingHtml).toContain('data-unsaved-warning-required="true"');
    expect(pendingHtml).toContain('data-slot="result-unsaved-reminder"');
    expect(pendingHtml).toContain("Xóa / Bỏ qua");
    expect(pendingHtml).toContain("Chụp phiên tiếp");

    // Saved decision at cap -> no unsaved warning; Next Session disabled.
    const limitReachedHtml = renderToStaticMarkup(
      <StripResultStep
        roomCode="482 910"
        activeFrame={frame}
        shots={[]}
        activeEffectId="original"
        canStartAnotherSession
        completedSessions={2}
        maxSessions={2}
        stripDecision="saved"
        savedDraftId="draft-123"
        onSaveDraft={() => {}}
        onDiscardStrip={() => {}}
        onStartNextSession={() => {}}
        onFinishToGallery={() => {}}
        onFinishToStudio={() => {}}
      />,
    );

    expect(limitReachedHtml).toContain('data-slot="room-step-result"');
    expect(limitReachedHtml).toContain('data-unsaved-warning-required="false"');
    expect(limitReachedHtml).not.toContain('data-slot="result-unsaved-reminder"');
    expect(limitReachedHtml).toContain('data-slot="result-save-draft-button"');
    expect(limitReachedHtml).toContain('data-slot="result-discard-button"');
    expect(limitReachedHtml).toContain("Đã lưu vào Thư viện ảnh");
    expect(limitReachedHtml).toContain('data-slot="result-session-limit-reached-note"');
    expect(limitReachedHtml).toContain("Đã đạt giới hạn 2 phiên");
    expect(limitReachedHtml).toContain('data-slot="result-finish-session-button"');
    expect(limitReachedHtml).toContain("Kết thúc &amp; Mở Chỉnh ảnh");
    expect(limitReachedHtml).not.toMatch(/#[0-9a-fA-F]{3,8}/);

    // When Host has already ended room, member keeps Result actions while Next Session is disabled.
    const endedNoticeHtml = renderToStaticMarkup(
      <StripResultStep
        roomCode="482 910"
        activeFrame={frame}
        shots={[]}
        activeEffectId="original"
        canStartAnotherSession={false}
        roomEndedByHost
        completedSessions={1}
        maxSessions={3}
        stripDecision="pending"
        onSaveDraft={() => {}}
        onDiscardStrip={() => {}}
        onStartNextSession={() => {}}
        onFinishToGallery={() => {}}
        onFinishToStudio={() => {}}
      />,
    );
    expect(endedNoticeHtml).toContain('data-room-ended-by-host="true"');
    expect(endedNoticeHtml).toContain('data-slot="result-room-ended-notice"');
    expect(endedNoticeHtml).toContain('data-slot="result-save-draft-button"');
    expect(endedNoticeHtml).toContain('data-slot="result-discard-button"');
    expect(endedNoticeHtml).toContain('data-slot="result-finish-session-button"');
  });
});
