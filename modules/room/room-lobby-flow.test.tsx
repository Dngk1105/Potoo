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
  StripPreview,
  StripResultStep,
  appendCapturedShot,
  applyFrameChangeToShots,
  applyRemoteShotSync,
  bumpMockRoomReadyReset,
  canEnterResultStep,
  canHostStartCapture,
  canKickTargetParticipant,
  computeBoothCameraGrid,
  deleteCapturedShotAt,
  getMockRoomHostIdentity,
  getMockRoomMetadata,
  getNextRoomStep,
  getPreviousRoomStep,
  getRoomFramePreset,
  isEffectSelectable,
  kickMockRoomParticipant,
  mergeMonotonicRoomSyncSettings,
  mergeRoomSettingsForPatch,
  parseRoomSyncSettings,
  resetMockRoomStore,
  resetReadyMapForParticipants,
  resolveCameraErrorReason,
  resolveRoomPermissions,
  resolveStepAfterRemoteShotSync,
  retakeAllCapturedShots,
  sanitizeRoomSettingsRecord,
  setMockRoomEffectId,
  setMockRoomFrameId,
  setMockRoomHostIdentity,
  setMockRoomLocked,
  setMockRoomShotSync,
  subscribeMockRoomMetadata,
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

    const serverRoleHostHtml = renderToStaticMarkup(
      <ToastProvider>
        <RoomLobbyFlow
          roomId="12345678-1234-4234-8234-123456789abc"
          roomPin="482910"
          mode="group"
          currentUserId="user-host"
          initialHostId="user-host"
          initialRole="host"
          initialStep="frame"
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
          initialStep="frame"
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
    setMockRoomFrameId(roomId, "grid-2x2");
    setMockRoomEffectId(roomId, "merge");
    const resetNonce = bumpMockRoomReadyReset(roomId);
    await host.bus.send({ type: "READY", payload: { ready: false } });
    await host.bus.send({ type: "ROOM_CHANGED" });

    expect(resetNonce).toBe(1);
    expect(getMockRoomMetadata(roomId).selectedFrameId).toBe("grid-2x2");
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

describe("Step 01 frame grid consolidation, read-only member gate, and optional camera", () => {
  test("merges all 4 frames into a single grid without vertical/grid category tabs and locks frame selection for member", () => {
    const memberHtml = renderToStaticMarkup(
      <LobbyFrameStep
        mode="group"
        selectedFrameId="duo-2"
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

    // No category sub-tabs ("Dọc (3–4 slot)", "Lưới & 2 lớn") — single unified grid under "Chọn khung ảnh".
    expect(memberHtml).toContain("Chọn khung ảnh");
    expect(memberHtml).not.toContain("Dọc (3–4 slot)");
    expect(memberHtml).not.toContain("Lưới &amp; 2 lớn");
    expect(memberHtml).toContain('data-slot="lobby-frame-grid" data-readonly="true"');
    expect(memberHtml).toContain('data-slot="lobby-member-frame-readonly-badge"');

    // Every frame button is disabled/read-only for member while showing the host-synced selection.
    const frameButtons = findButtonTags(memberHtml, 'data-slot="lobby-frame-option"');
    expect(frameButtons).toHaveLength(4);
    expect(frameButtons.every((tag) => tag.includes('disabled=""'))).toBe(true);
    expect(memberHtml).toContain('data-frame-id="duo-2" data-selected="true"');

    // Proceeding to Step 02 is enabled even when camera is OFF.
    const proceedButtons = findButtonTags(memberHtml, 'data-slot="lobby-proceed-capture"');
    expect(proceedButtons).toHaveLength(1);
    expect(proceedButtons[0]).not.toContain('disabled=""');
  });
});

describe("Symmetric camera grid (1-8 participants, even/odd) and white tiles for camera-off members", () => {
  test("computes exact symmetric layouts for 1..8 participants with zero overlap and full area coverage", () => {
    const expectedPatterns: Record<number, { cols: number; rows: number; pattern: string }> = {
      1: { cols: 1, rows: 1, pattern: "1x1" },
      2: { cols: 2, rows: 1, pattern: "1x2" },
      3: { cols: 2, rows: 2, pattern: "odd-3" },
      4: { cols: 2, rows: 2, pattern: "2x2" },
      5: { cols: 3, rows: 2, pattern: "odd-5" },
      6: { cols: 3, rows: 2, pattern: "2x3" },
      7: { cols: 4, rows: 2, pattern: "odd-7" },
      8: { cols: 4, rows: 2, pattern: "2x4" },
    };

    for (let count = 1; count <= 8; count += 1) {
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

  test("renders white tile for camera-off member in BoothCaptureStep and StripPreview while allowing host capture", () => {
    const videoRef = React.createRef<HTMLVideoElement>();
    const threeParticipants = buildParticipants(3, 0);
    const hostPermissions = resolveRoomPermissions({
      userId: "host-quan",
      hostId: "host-quan",
    });

    // Host camera ON, member-2 OFF, member-3 ON -> host can still shoot; member-2 tile is white.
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
        permissions={hostPermissions}
        activeFrame={getRoomFramePreset("vertical-4")}
        shots={[]}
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
        onDeleteSlot={() => {}}
        onChangeFrame={() => {}}
      />,
    );

    expect(hostCamOnHtml).toContain('data-grid-pattern="odd-3"');
    expect(hostCamOnHtml).toContain(
      'data-identity="host-quan" data-role="host" data-featured-host="true"',
    );
    expect(hostCamOnHtml).toContain(
      'data-identity="member-2" data-role="member" data-featured-host="false" data-col-span="1" data-row-span="1" data-camera-state="off" data-blank-white="true"',
    );
    expect(hostCamOnHtml).toContain("bg-white");
    // Host camera is ON -> capture buttons are enabled and camera-required hint is absent.
    expect(hostCamOnHtml).not.toContain('data-slot="booth-host-camera-required-hint"');
    const autoOnBtns = findButtonTags(hostCamOnHtml, 'data-slot="booth-auto-capture"');
    const singleOnBtns = findButtonTags(hostCamOnHtml, 'data-slot="booth-single-capture"');
    expect(autoOnBtns).toHaveLength(1);
    expect(singleOnBtns).toHaveLength(1);
    expect(autoOnBtns[0]).not.toContain('disabled=""');
    expect(singleOnBtns[0]).not.toContain('disabled=""');

    // Composite fallback in StripPreview also renders white cell for camera-off member.
    const compositeShot: CapturedShot = {
      id: "shot-comp-1",
      round: 1,
      slotIndex: 0,
      capturedAt: "12:00:00",
      effectId: "original",
      dataUrl: null,
      participantCount: 3,
      gridCols: 2,
      gridRows: 2,
      tiles: [
        {
          identity: "host-quan",
          role: "host",
          cameraActive: true,
          colStart: 0,
          rowStart: 0,
          colSpan: 1,
          rowSpan: 2,
          isFeaturedHost: true,
        },
        {
          identity: "member-2",
          role: "member",
          cameraActive: false,
          colStart: 1,
          rowStart: 0,
          colSpan: 1,
          rowSpan: 1,
          isFeaturedHost: false,
        },
        {
          identity: "member-3",
          role: "member",
          cameraActive: true,
          colStart: 1,
          rowStart: 1,
          colSpan: 1,
          rowSpan: 1,
          isFeaturedHost: false,
        },
      ],
    };
    const stripHtml = renderToStaticMarkup(
      <StripPreview
        preset={getRoomFramePreset("vertical-4")}
        shots={[compositeShot]}
        effectId="original"
        canDeleteSlot
        onDeleteSlot={() => {}}
      />,
    );
    expect(stripHtml).toContain('data-slot="strip-shot-composite-grid"');
    expect(stripHtml).toContain(
      'data-identity="member-2" data-camera-state="off" data-blank-white="true"',
    );
    expect(stripHtml).toContain("bg-white");
    expect(stripHtml).toContain('data-slot="strip-delete-slot-button"');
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

  test("displays all 8 participants (3rd through 8th included) in scrollable list for both host and member", () => {
    const videoRef = React.createRef<HTMLVideoElement>();
    const eightParticipants = buildParticipants(8, 0);

    for (const viewerIdentity of ["host-quan", "member-8"]) {
      const html = renderToStaticMarkup(
        <BoothCaptureStep
          mode="group"
          roomCode="ABCxyz"
          currentIdentity={viewerIdentity}
          hostIdentity="host-quan"
          participants={eightParticipants}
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
          activeFrame={getRoomFramePreset("vertical-4")}
          shots={[]}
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
          onChangeFrame={() => {}}
        />,
      );

      expect(html).toContain('data-participant-count="8"');
      expect(html).toContain("overflow-y-auto");
      expect(html).toContain('data-grid-pattern="2x4"');
      for (const participant of eightParticipants) {
        expect(html).toContain(`data-identity="${participant.identity}"`);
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
        onDeleteSlot={() => {}}
        onChangeFrame={() => {}}
      />,
    );

    // Member MUST NOT see host-only controls and Merge button MUST be disabled.
    const memberMergeBtns = findButtonTags(memberHtml, 'data-effect-id="merge"');
    expect(memberMergeBtns).toHaveLength(1);
    expect(memberMergeBtns[0]).toContain('disabled=""');
    expect(memberHtml).not.toContain('data-slot="strip-delete-slot-button"');
    expect(memberHtml).not.toContain('data-slot="booth-retake-all-button"');
    expect(memberHtml).not.toContain('data-slot="booth-retake-button"');
    expect(memberHtml).not.toContain('data-slot="booth-change-frame"');
    expect(memberHtml).not.toContain('data-slot="booth-undo-last-shot"');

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
        onDeleteSlot={() => {}}
        onChangeFrame={() => {}}
      />,
    );

    // Host sees enabled Merge, delete-slot buttons, Đổi Frame, Undo, and dialog-gated Retake.
    const hostMergeBtns = findButtonTags(hostHtml, 'data-effect-id="merge"');
    expect(hostMergeBtns).toHaveLength(1);
    expect(hostMergeBtns[0]).not.toContain('disabled=""');
    expect(hostHtml).toContain('data-slot="strip-delete-slot-button"');
    expect(hostHtml).toContain('data-slot="booth-change-frame"');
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
        onDeleteSlot={() => {}}
        onChangeFrame={() => {}}
      />,
    );
    const disabledUndoBtns = findButtonTags(hostUndoUsedHtml, 'data-slot="booth-undo-last-shot"');
    expect(disabledUndoBtns).toHaveLength(1);
    expect(disabledUndoBtns[0]).toContain('disabled=""');

    // Empty and over-capacity (>8) camera grid edge cases.
    expect(computeBoothCameraGrid([], null)).toEqual({
      cols: 1,
      rows: 1,
      pattern: "1x1",
      tiles: [],
    });
    expect(computeBoothCameraGrid(buildParticipants(10, 0), "host-quan").tiles).toHaveLength(8);

    // Step 03 also hides Retake and locks frame switcher for member.
    const memberResultHtml = renderToStaticMarkup(
      <StripResultStep
        mode="group"
        roomCode="ABCxyz"
        activeFrame={getRoomFramePreset("vertical-4")}
        shots={SAMPLE_SHOTS}
        activeEffectId="original"
        canSelectFrame={false}
        canRetake={false}
        onSelectFrame={() => {}}
        onDownload={() => {}}
        onShare={() => {}}
        onRetake={() => {}}
      />,
    );
    expect(memberResultHtml).not.toContain('data-slot="result-retake-button"');
    const memberResultFrames = findButtonTags(memberResultHtml, 'data-slot="result-frame-option"');
    expect(memberResultFrames).toHaveLength(4);
    expect(memberResultFrames.every((tag) => tag.includes('disabled=""'))).toBe(true);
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

    // Capturing shot 3 re-enables canUndoLastShot; deleting a slot resets canUndoLastShot to false.
    state = appendCapturedShot(state, SAMPLE_SHOTS[2], 4);
    expect(state.canUndoLastShot).toBe(true);
    expect(deleteCapturedShotAt(state, 0, false)).toBe(state);
    state = deleteCapturedShotAt(state, 0, true);
    expect(state.shots).toHaveLength(1);
    expect(state.shots[0].slotIndex).toBe(0);
    expect(state.canUndoLastShot).toBe(false);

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

    // Remote shot sync applies undo-last, delete-slot, and retake-all cleanly on peers.
    const afterRemoteUndo = applyRemoteShotSync(fullState, {
      revision: 1,
      kind: "undo-last",
      shotCount: 3,
    });
    expect(afterRemoteUndo.shots).toHaveLength(3);
    expect(afterRemoteUndo.canUndoLastShot).toBe(false);

    const afterRemoteDelete = applyRemoteShotSync(afterRemoteUndo, {
      revision: 2,
      kind: "delete-slot",
      slotIndex: 1,
      shotCount: 2,
    });
    expect(afterRemoteDelete.shots.map((item) => item.id)).toEqual(["shot-1", "shot-3"]);
    expect(afterRemoteDelete.shots.map((item) => item.slotIndex)).toEqual([0, 1]);

    const afterRemoteRetake = applyRemoteShotSync(afterRemoteDelete, {
      revision: 3,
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
        framePresetId: "grid-2x2",
        effectId: "merge",
        readyResetNonce: 4,
        shotSync: { revision: 2, kind: "undo-last", shotCount: 1 },
      }),
    ).toEqual({
      framePresetId: "grid-2x2",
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
          initialFrameId="grid-2x2"
          initialParticipants={SAMPLE_PARTICIPANTS}
          initialRoomSettings={{
            framePresetId: "grid-2x2",
            effectId: "merge",
            readyResetNonce: 4,
            shotSync: { revision: 3, kind: "undo-last", shotCount: 1 },
          }}
        />
      </ToastProvider>,
    );
    expect(groupMergeHtml).toContain('data-slot="booth-merge-indicator"');
    expect(groupMergeHtml).toContain('data-frame-id="grid-2x2"');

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
            framePresetId: "vertical-4",
            effectId: "merge",
            readyResetNonce: 2,
          }}
        />
      </ToastProvider>,
    );
    expect(soloFallbackHtml).not.toContain('data-slot="booth-merge-indicator"');
    expect(soloFallbackHtml).toContain('data-effect-id="original"');
  });

  test("moves member out of Step 03 (download) back to Step 02 (capture) on remote retake-all or insufficient shots", () => {
    // Member on Step 03 receives retake-all -> must return to Step 02 (capture).
    expect(
      resolveStepAfterRemoteShotSync(
        "download",
        { revision: 1, kind: "retake-all", shotCount: 0 },
        4,
      ),
    ).toBe("capture");

    // Peers already on frame or capture stay where they are on retake-all.
    expect(
      resolveStepAfterRemoteShotSync("frame", { revision: 1, kind: "retake-all", shotCount: 0 }, 4),
    ).toBe("frame");
    expect(
      resolveStepAfterRemoteShotSync(
        "capture",
        { revision: 1, kind: "retake-all", shotCount: 0 },
        4,
      ),
    ).toBe("capture");

    // Member on Step 03 receives undo-last or delete-slot that leaves fewer shots than required slots -> returns to capture.
    expect(
      resolveStepAfterRemoteShotSync(
        "download",
        { revision: 2, kind: "undo-last", shotCount: 3 },
        4,
      ),
    ).toBe("capture");
    expect(
      resolveStepAfterRemoteShotSync(
        "download",
        { revision: 3, kind: "delete-slot", slotIndex: 1, shotCount: 2 },
        4,
      ),
    ).toBe("capture");

    // Member on Step 03 stays on download if remaining shots still fill the active frame (e.g. duo-2).
    expect(
      resolveStepAfterRemoteShotSync(
        "download",
        { revision: 4, kind: "delete-slot", slotIndex: 2, shotCount: 2 },
        2,
      ),
    ).toBe("download");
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
      framePresetId: "vertical-4",
    };
    const merged = mergeRoomSettingsForPatch(existingRaw, {
      framePresetId: "grid-2x2",
      effectId: "bw",
      readyResetNonce: 2,
      shotSync: { revision: 3, kind: "retake-all", shotCount: 0 },
    });

    // Foreign keys written by other packages remain intact alongside updated ui-shell sync fields.
    expect(merged).toEqual({
      editorTheme: "sepia",
      countdownSec: 5,
      boothConfig: { mirror: true, maxRounds: 4 },
      framePresetId: "grid-2x2",
      effectId: "bw",
      readyResetNonce: 2,
      shotSync: { revision: 3, kind: "retake-all", shotCount: 0 },
    });
    // Original raw object is not mutated in place.
    expect(existingRaw.framePresetId).toBe("vertical-4");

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
          initialFrameId="grid-2x2"
          initialRoomSettings={{ framePresetId: "grid-2x2", effectId: "bw" }}
          initialRawRoomSettings={existingRaw}
        />
      </ToastProvider>,
    );
    expect(rawSettingsHtml).toContain('data-frame-id="grid-2x2"');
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

    // BoothCaptureStep renders old-host (camera OFF) as white blank member tile and marks only new-host as host.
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
        cameraActiveByIdentity={{ "new-host": true, "old-host": false, "member-3": true }}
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
    expect(transferHtml).toContain(
      'data-identity="new-host" data-role="host" data-featured-host="true"',
    );
    expect(transferHtml).toContain(
      'data-identity="old-host" data-role="member" data-featured-host="false" data-col-span="1" data-row-span="1" data-camera-state="off" data-blank-white="true"',
    );

    // Monotonic merge never regresses readyResetNonce or shotSync.revision on stale DB reads.
    const currentSync = {
      framePresetId: "grid-2x2" as const,
      effectId: "bw" as const,
      readyResetNonce: 5,
      shotSync: { revision: 4, kind: "undo-last" as const, shotCount: 2 },
    };
    const staleIncoming = {
      framePresetId: "grid-2x2" as const,
      effectId: "bw" as const,
      readyResetNonce: 2,
      shotSync: { revision: 1, kind: "delete-slot" as const, slotIndex: 0, shotCount: 3 },
    };
    expect(mergeMonotonicRoomSyncSettings(currentSync, staleIncoming)).toEqual(currentSync);

    // Combined frame slot increase (duo-2 -> vertical-4) + shotSync with shotCount=2 moves Step 03 back to capture.
    const newerIncoming = {
      framePresetId: "vertical-4" as const,
      readyResetNonce: 6,
      shotSync: { revision: 5, kind: "undo-last" as const, shotCount: 2 },
    };
    const mergedNewer = mergeMonotonicRoomSyncSettings(currentSync, newerIncoming);
    expect(mergedNewer.framePresetId).toBe("vertical-4");
    expect(mergedNewer.readyResetNonce).toBe(6);
    expect(mergedNewer.shotSync).toEqual({ revision: 5, kind: "undo-last", shotCount: 2 });
    const nextSlots = getRoomFramePreset(mergedNewer.framePresetId).manifest.slots.length;
    expect(resolveStepAfterRemoteShotSync("download", mergedNewer.shotSync!, nextSlots)).toBe(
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
});
