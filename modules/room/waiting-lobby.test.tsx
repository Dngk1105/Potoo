import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, test } from "vitest";
import type { RoomParticipant } from "@/core/contracts";
import { ToastProvider } from "@/core/ui";
import {
  LobbyFrameStep,
  LobbyStep,
  MAX_ROOM_PARTICIPANTS,
  ROOM_FLOW_STEPS,
  ROOM_FRAME_PRESETS,
  RoomLobbyFlow,
  StripResultStep,
  WaitingRoomScreen,
  admitMockRoomParticipant,
  canAdmitMoreParticipants,
  canStartNextSession,
  getAllowedFramePresets,
  getMockRoomMetadata,
  getRemainingSessions,
  getRoomFramePreset,
  getRoundCountForFrame,
  isFrameAllowedForParticipantCount,
  isParticipantAdmitted,
  mergeMonotonicRoomSyncSettings,
  mergeRoomSettingsForPatch,
  normalizeFrameLayoutKind,
  parseRoomSyncSettings,
  partitionRoomParticipants,
  resetMockRoomStore,
  resolveRoomPermissions,
  resolveValidFrameForParticipantCount,
  setMockRoomCompletedSessions,
  setMockRoomFlowStep,
  setMockRoomMaxSessions,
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

describe("Waiting Room & Lobby admission logic (Slice 3)", () => {
  test("partitions host, admitted members, and pending waiting-room members with 4-person cap", () => {
    expect(MAX_ROOM_PARTICIPANTS).toBe(4);
    expect(isParticipantAdmitted("host-quan", "host-quan", [])).toBe(true);
    expect(isParticipantAdmitted("member-linh", "host-quan", [])).toBe(false);
    expect(isParticipantAdmitted("member-linh", "host-quan", ["member-linh"])).toBe(true);

    const partitioned = partitionRoomParticipants(FOUR_PARTICIPANTS, "host-quan", ["member-linh"]);
    expect(partitioned.admitted.map((p) => p.identity)).toEqual(["host-quan", "member-linh"]);
    expect(partitioned.pending.map((p) => p.identity)).toEqual(["member-minh", "member-an"]);

    expect(canAdmitMoreParticipants(1)).toBe(true);
    expect(canAdmitMoreParticipants(3)).toBe(true);
    expect(canAdmitMoreParticipants(4)).toBe(false);

    // Host is always prioritized into admitted even when listed last, and overflow participants stay pending (never dropped).
    const fiveParticipants: readonly RoomParticipant[] = [
      { identity: "member-1", attributes: { role: "member" } },
      { identity: "member-2", attributes: { role: "member" } },
      { identity: "member-3", attributes: { role: "member" } },
      { identity: "member-4", attributes: { role: "member" } },
      { identity: "host-quan", attributes: { role: "host" } },
    ];
    const capped = partitionRoomParticipants(fiveParticipants, "host-quan", [
      "member-1",
      "member-2",
      "member-3",
      "member-4",
    ]);
    expect(capped.admitted.map((p) => p.identity)).toEqual([
      "host-quan",
      "member-1",
      "member-2",
      "member-3",
    ]);
    expect(capped.pending.map((p) => p.identity)).toEqual(["member-4"]);
  });

  test("renders WaitingRoomScreen for non-admitted member and blocks lobby/capture UI", () => {
    const html = renderToStaticMarkup(
      <ToastProvider>
        <RoomLobbyFlow
          roomId="room-waiting-1"
          roomPin="482910"
          currentUserId="member-linh"
          initialRole="member"
          initialHostId="host-quan"
          initialParticipants={FOUR_PARTICIPANTS.slice(0, 2)}
          initialRoomSettings={{ admittedIdentities: ["host-quan"] }}
          adapterConfig={{ realtime: "mock", media: "mock" }}
        />
      </ToastProvider>,
    );

    expect(html).toContain('data-slot="room-waiting-screen"');
    expect(html).toContain("Đang chờ host duyệt vào phòng");
    expect(html).toContain("482 910");
    expect(html).toContain('data-slot="waiting-leave-room-button"');
    expect(html).toContain("Rời phòng");
    expect(html).not.toContain('data-slot="room-step-lobby"');
    expect(html).not.toContain('data-slot="room-step-frame"');
    expect(html).not.toContain('data-slot="room-step-capture"');
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  test("renders LobbyStep for admitted member and shows Accept/Từ chối waiting queue only for host", () => {
    const videoRef = React.createRef<HTMLVideoElement>();

    const hostHtml = renderToStaticMarkup(
      <LobbyStep
        roomId="12345678-1234-4234-8234-123456789abc"
        roomCode="482 910"
        currentIdentity="host-quan"
        hostIdentity="host-quan"
        admittedParticipants={FOUR_PARTICIPANTS.slice(0, 2)}
        pendingParticipants={FOUR_PARTICIPANTS.slice(2, 3)}
        readyByIdentity={{ "host-quan": true, "member-linh": false }}
        camEnabledByIdentity={{ "host-quan": true, "member-linh": false }}
        permissions={resolveRoomPermissions({ userId: "host-quan", hostId: "host-quan" })}
        isRoomLocked={false}
        onToggleLockRoom={() => {}}
        onAcceptPending={() => {}}
        onRejectPending={() => {}}
        onKickParticipant={() => {}}
        maxSessions={3}
        completedSessions={0}
        onChangeMaxSessions={() => {}}
        cameraActive={false}
        cameraLoading={false}
        cameraErrorReason={null}
        videoRef={videoRef}
        onToggleCamera={() => {}}
        onRetryCamera={() => {}}
        micEnabled
        onToggleMic={() => {}}
        localReady
        onToggleReady={() => {}}
        onProceedToFrame={() => {}}
      />,
    );

    expect(hostHtml).toContain('data-slot="host-waiting-queue"');
    expect(hostHtml).toContain("member-minh");
    expect(hostHtml).toContain('data-slot="waiting-accept-button"');
    expect(hostHtml).toContain("Accept");
    expect(hostHtml).toContain('data-slot="waiting-reject-button"');
    expect(hostHtml).toContain("Từ chối");
    expect(hostHtml).toContain('data-slot="lobby-proceed-frame"');
    expect(hostHtml).toContain("0/3 phiên");
    expect(hostHtml).not.toMatch(/#[0-9a-fA-F]{3,8}/);

    const memberHtml = renderToStaticMarkup(
      <LobbyStep
        roomId="12345678-1234-4234-8234-123456789abc"
        roomCode="482 910"
        currentIdentity="member-linh"
        hostIdentity="host-quan"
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
        onChangeMaxSessions={() => {}}
        cameraActive={false}
        cameraLoading={false}
        cameraErrorReason={null}
        videoRef={videoRef}
        onToggleCamera={() => {}}
        onRetryCamera={() => {}}
        micEnabled
        onToggleMic={() => {}}
        localReady
        onToggleReady={() => {}}
        onProceedToFrame={() => {}}
      />,
    );

    expect(memberHtml).not.toContain('data-slot="host-waiting-queue"');
    expect(memberHtml).not.toContain('data-slot="lobby-proceed-frame"');
    expect(memberHtml).toContain('data-slot="lobby-member-wait-frame-hint"');
    expect(memberHtml).toContain('data-slot="lobby-ready-button"');
  });

  test("renders standalone WaitingRoomScreen with no hardcoded hex colors", () => {
    const html = renderToStaticMarkup(
      <WaitingRoomScreen
        roomCode="999 000"
        currentIdentity="member-an"
        hostIdentity="host-quan"
        onLeaveRoom={() => {}}
      />,
    );
    expect(html).toContain("Đang chờ host duyệt vào phòng");
    expect(html).toContain("member-an");
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});

describe("5 fixed frames (2/3/4/6/8), slot % x === 0 rule, round = slot, and session limit (Slice 4)", () => {
  test("exposes exact 5 presets (2, 3, 4, 6, 8 slots) and enforces slot % x === 0 for x = 1..4", () => {
    expect(ROOM_FLOW_STEPS.map((s) => `${s.number} ${s.label}`)).toEqual([
      "01 Lobby",
      "02 Chọn khung ảnh",
      "03 Chụp ảnh",
      "04 Kết quả phiên",
    ]);

    expect(ROOM_FRAME_PRESETS.map((p) => p.manifest.slots.length)).toEqual([2, 3, 4, 6, 8]);
    for (const preset of ROOM_FRAME_PRESETS) {
      expect(getRoundCountForFrame(preset)).toBe(preset.manifest.slots.length);
    }

    // Legacy ID compatibility.
    expect(normalizeFrameLayoutKind("duo-2")).toBe("slots-2");
    expect(normalizeFrameLayoutKind("vertical-3")).toBe("slots-3");
    expect(normalizeFrameLayoutKind("vertical-4")).toBe("slots-4");
    expect(normalizeFrameLayoutKind("grid-2x2")).toBe("slots-4");

    // Rule: x === 1 -> all 5; x > 1 -> slot % x === 0.
    expect(getAllowedFramePresets(1).map((p) => p.manifest.slots.length)).toEqual([2, 3, 4, 6, 8]);
    expect(getAllowedFramePresets(2).map((p) => p.manifest.slots.length)).toEqual([2, 4, 6, 8]);
    expect(getAllowedFramePresets(3).map((p) => p.manifest.slots.length)).toEqual([3, 6]);
    expect(getAllowedFramePresets(4).map((p) => p.manifest.slots.length)).toEqual([4, 8]);

    expect(isFrameAllowedForParticipantCount(3, 2)).toBe(false);
    expect(isFrameAllowedForParticipantCount(4, 3)).toBe(false);
    expect(isFrameAllowedForParticipantCount(6, 3)).toBe(true);
    expect(isFrameAllowedForParticipantCount(6, 4)).toBe(false);
    expect(isFrameAllowedForParticipantCount(8, 4)).toBe(true);

    // Auto-resolution when current frame is invalid for participant count.
    expect(resolveValidFrameForParticipantCount("slots-4", 3).id).toBe("slots-3");
    expect(resolveValidFrameForParticipantCount("slots-3", 4).id).toBe("slots-4");
    expect(resolveValidFrameForParticipantCount("slots-6", 2).id).toBe("slots-6");
  });

  test("renders LobbyFrameStep disabling disallowed frames for 3 participants and showing round = slot", () => {
    const html = renderToStaticMarkup(
      <LobbyFrameStep
        selectedFrameId="slots-6"
        onSelectFrame={() => {}}
        permissions={resolveRoomPermissions({ userId: "host-quan", hostId: "host-quan" })}
        cameraActive
        cameraLoading={false}
        cameraErrorReason={null}
        onToggleCamera={() => {}}
        onRetryCamera={() => {}}
        micEnabled
        onToggleMic={() => {}}
        isReady
        onToggleReady={() => {}}
        readyCount={3}
        participantCount={3}
        maxSessions={2}
        completedSessions={0}
        onBackToLobby={() => {}}
        onProceedToCapture={() => {}}
      />,
    );

    expect(html).toContain('data-slot="frame-fixed-rounds-badge"');
    expect(html).toContain("6 round (= 6 slot)");
    expect(html).toContain('data-frame-id="slots-2" data-slot-count="2" data-allowed="false"');
    expect(html).toContain('data-frame-id="slots-3" data-slot-count="3" data-allowed="true"');
    expect(html).toContain('data-frame-id="slots-4" data-slot-count="4" data-allowed="false"');
    expect(html).toContain('data-frame-id="slots-6" data-slot-count="6" data-allowed="true"');
    expect(html).toContain('data-frame-id="slots-8" data-slot-count="8" data-allowed="false"');
    expect(html).toContain("không chia hết cho 3 người");
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });

  test("persists admittedIdentities, flowStep, maxSessions, and completedSessions across settings sync & mock store", () => {
    const parsed = parseRoomSyncSettings({
      flowStep: "frame",
      admittedIdentities: ["host-quan", "member-linh", "member-linh"],
      maxSessions: 3,
      completedSessions: 1,
      framePresetId: "slots-6",
    });
    expect(parsed).toEqual({
      flowStep: "frame",
      admittedIdentities: ["host-quan", "member-linh"],
      maxSessions: 3,
      completedSessions: 1,
      framePresetId: "slots-6",
    });

    const merged = mergeMonotonicRoomSyncSettings(
      { completedSessions: 2, maxSessions: 3 },
      { completedSessions: 1, maxSessions: null },
    );
    expect(merged.completedSessions).toBe(2);
    expect(merged.maxSessions).toBeNull();

    const patched = mergeRoomSettingsForPatch({ externalKey: "keep" }, parsed);
    expect(patched.externalKey).toBe("keep");
    expect(patched.admittedIdentities).toEqual(["host-quan", "member-linh"]);
    expect(patched.maxSessions).toBe(3);

    admitMockRoomParticipant("room-sync-meta", "member-linh");
    setMockRoomFlowStep("room-sync-meta", "capture");
    setMockRoomMaxSessions("room-sync-meta", 2);
    setMockRoomCompletedSessions("room-sync-meta", 1);
    const meta = getMockRoomMetadata("room-sync-meta");
    expect(meta.admittedIdentities).toEqual(["member-linh"]);
    expect(meta.flowStep).toBe("capture");
    expect(meta.maxSessions).toBe(2);
    expect(meta.completedSessions).toBe(1);
  });
});

describe("Session result step: Save draft, Discard, Session limit cap, and Finish (Slice 5)", () => {
  test("computes session limits and renders Save/Discard/Next Session/Finish states cleanly", () => {
    expect(canStartNextSession(0, null)).toBe(true);
    expect(getRemainingSessions(2, null)).toBeNull();
    expect(canStartNextSession(1, 2)).toBe(true);
    expect(getRemainingSessions(1, 2)).toBe(1);
    expect(canStartNextSession(2, 2)).toBe(false);
    expect(getRemainingSessions(2, 2)).toBe(0);

    const frame = getRoomFramePreset("slots-4");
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
    expect(limitReachedHtml).toContain('data-slot="result-save-draft-button"');
    expect(limitReachedHtml).toContain('data-slot="result-discard-button"');
    expect(limitReachedHtml).toContain("Đã lưu vào Thư viện ảnh");
    expect(limitReachedHtml).toContain('data-slot="result-session-limit-reached-note"');
    expect(limitReachedHtml).toContain("Đã đạt giới hạn 2 phiên");
    expect(limitReachedHtml).toContain('data-slot="result-finish-session-button"');
    expect(limitReachedHtml).toContain("Kết thúc &amp; Mở Chỉnh ảnh");
    expect(limitReachedHtml).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});
