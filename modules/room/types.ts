import { can } from "@/core/auth";
import type { FrameManifest, ParticipantRole, RoomParticipant } from "@/core/contracts";
import type { CameraPermissionErrorReason, StepBarItem } from "@/core/ui";
import { mapMediaErrorToReason } from "@/core/ui";

export type RoomFlowStep = "frame" | "capture" | "download";

export type RoomMode = "solo" | "couple" | "group";

export type BoothEffectId = "original" | "bw" | "merge";

export type FrameLayoutKind = "vertical-4" | "vertical-3" | "grid-2x2" | "duo-2";

export interface RoomFramePreset {
  readonly id: FrameLayoutKind;
  readonly label: string;
  readonly shortLabel: string;
  readonly description: string;
  readonly aspectHint: string;
  readonly category: "vertical" | "grid";
  readonly manifest: FrameManifest;
}

export interface BoothEffectOption {
  readonly id: BoothEffectId;
  readonly label: string;
  readonly description: string;
  readonly minParticipants: number;
}

export interface CapturedShot {
  readonly id: string;
  readonly round: number;
  readonly slotIndex: number;
  readonly capturedAt: string;
  readonly effectId: BoothEffectId;
  readonly dataUrl: string | null;
  readonly participantCount: number;
}

export interface ActiveCountdownState {
  readonly sessionId: string;
  readonly requestId: string;
  readonly round: number;
  readonly delayMs: number;
  readonly endsAt: number;
  readonly remainingMs: number;
  readonly autoRemainingRounds: number;
}

export interface RoomPermissions {
  readonly canManageRoom: boolean;
  readonly canStartShot: boolean;
  readonly canSelectFrame: boolean;
  readonly canLockRoom: boolean;
  readonly canKickParticipant: boolean;
}

export const ROOM_FLOW_STEPS: readonly StepBarItem[] = [
  { id: "frame", number: "01", label: "Chọn khung ảnh" },
  { id: "capture", number: "02", label: "Chụp ảnh" },
  { id: "download", number: "03", label: "Tải về máy" },
];

export const ROOM_FRAME_PRESETS: readonly RoomFramePreset[] = [
  {
    id: "vertical-4",
    label: "4 dọc",
    shortLabel: "4 dọc",
    description: "Strip 2×6 kinh điển với 4 slot xếp thẳng đứng.",
    aspectHint: "4 slot · 2×6",
    category: "vertical",
    manifest: {
      version: 1,
      width: 600,
      height: 1800,
      overlay: "frames/paper-strip-4-vertical.png",
      slots: [
        { x: 48, y: 64, width: 504, height: 360, radius: 16 },
        { x: 48, y: 452, width: 504, height: 360, radius: 16 },
        { x: 48, y: 840, width: 504, height: 360, radius: 16 },
        { x: 48, y: 1228, width: 504, height: 360, radius: 16 },
      ],
    },
  },
  {
    id: "vertical-3",
    label: "3 dọc",
    shortLabel: "3 dọc",
    description: "Strip 3 slot gọn gàng, chừa khoảng viết ghi chú cuối khung.",
    aspectHint: "3 slot · 2×5",
    category: "vertical",
    manifest: {
      version: 1,
      width: 600,
      height: 1440,
      overlay: "frames/paper-strip-3-vertical.png",
      slots: [
        { x: 48, y: 64, width: 504, height: 380, radius: 16 },
        { x: 48, y: 476, width: 504, height: 380, radius: 16 },
        { x: 48, y: 888, width: 504, height: 380, radius: 16 },
      ],
    },
  },
  {
    id: "grid-2x2",
    label: "2×2",
    shortLabel: "2×2",
    description: "Lưới 4 slot cân đối, nổi bật khi chụp đôi hoặc chụp nhóm.",
    aspectHint: "4 slot · 4×6",
    category: "grid",
    manifest: {
      version: 1,
      width: 1200,
      height: 1500,
      overlay: "frames/paper-grid-2x2.png",
      slots: [
        { x: 72, y: 96, width: 504, height: 560, radius: 20 },
        { x: 624, y: 96, width: 504, height: 560, radius: 20 },
        { x: 72, y: 704, width: 504, height: 560, radius: 20 },
        { x: 624, y: 704, width: 504, height: 560, radius: 20 },
      ],
    },
  },
  {
    id: "duo-2",
    label: "2 lớn",
    shortLabel: "2 lớn",
    description: "2 slot khổ lớn tôn biểu cảm, phù hợp cho ảnh kỷ niệm sắc nét.",
    aspectHint: "2 slot · Lớn",
    category: "grid",
    manifest: {
      version: 1,
      width: 900,
      height: 1400,
      overlay: "frames/paper-duo-2-large.png",
      slots: [
        { x: 64, y: 80, width: 772, height: 540, radius: 24 },
        { x: 64, y: 664, width: 772, height: 540, radius: 24 },
      ],
    },
  },
] as const;

export const BOOTH_EFFECTS: readonly BoothEffectOption[] = [
  {
    id: "original",
    label: "Gốc",
    description: "Giữ màu tự nhiên từ nguồn camera.",
    minParticipants: 1,
  },
  {
    id: "bw",
    label: "Trắng đen",
    description: "Tương phản film monochrome cổ điển.",
    minParticipants: 1,
  },
  {
    id: "merge",
    label: "Merge (từ 2 người)",
    description: "Ghép chung khung hình khi room có từ 2 người trở lên.",
    minParticipants: 2,
  },
] as const;

export function getRoomFramePreset(frameId: string | null | undefined): RoomFramePreset {
  return ROOM_FRAME_PRESETS.find((preset) => preset.id === frameId) ?? ROOM_FRAME_PRESETS[0];
}

export function normalizeRoomMode(value: string | null | undefined): RoomMode {
  if (value === "solo" || value === "couple" || value === "group") {
    return value;
  }
  if (value === "duo") {
    return "couple";
  }
  return "group";
}

export function normalizeParticipantRole(value: string | null | undefined): ParticipantRole {
  return value === "member" ? "member" : "host";
}

export function normalizeRoomFlowStep(value: string | null | undefined): RoomFlowStep {
  if (value === "frame" || value === "capture" || value === "download") {
    return value;
  }
  return "frame";
}

/** Resolve all room UI capability gates exclusively through core/auth can(). */
export function resolveRoomPermissions(input: {
  userId: string | null;
  hostId: string | null;
}): RoomPermissions {
  const canManageRoom = can({
    action: "manage-room",
    userId: input.userId,
    hostId: input.hostId,
  });

  return {
    canManageRoom,
    canStartShot: canManageRoom,
    canSelectFrame: canManageRoom,
    canLockRoom: canManageRoom,
    canKickParticipant: canManageRoom,
  };
}

/** Check whether a specific participant row can be kicked by the active user. */
export function canKickTargetParticipant(input: {
  userId: string | null;
  hostId: string | null;
  target: RoomParticipant;
}): boolean {
  if (!input.userId || input.target.identity === input.userId) {
    return false;
  }
  return can({
    action: "manage-room",
    userId: input.userId,
    hostId: input.hostId,
  });
}

export function isEffectSelectable(
  effect: BoothEffectOption,
  mode: RoomMode,
  participantCount: number,
): boolean {
  if (effect.minParticipants <= 1) {
    return true;
  }
  return mode !== "solo" && participantCount >= effect.minParticipants;
}

export function getNextRoomStep(step: RoomFlowStep): RoomFlowStep {
  if (step === "frame") return "capture";
  if (step === "capture") return "download";
  return "download";
}

export function getPreviousRoomStep(step: RoomFlowStep): RoomFlowStep {
  if (step === "download") return "capture";
  if (step === "capture") return "frame";
  return "frame";
}

export function canEnterResultStep(capturedCount: number, totalSlots: number): boolean {
  return totalSlots > 0 && capturedCount >= totalSlots;
}

/** Extract a normalized camera permission reason from direct or wrapped adapter errors. */
export function resolveCameraErrorReason(error: unknown): CameraPermissionErrorReason {
  const direct = mapMediaErrorToReason(error);
  if (direct !== "unknown") {
    return direct;
  }
  if (error && typeof error === "object" && "cause" in error) {
    return mapMediaErrorToReason((error as { cause?: unknown }).cause);
  }
  return "unknown";
}

export function formatRoomCode(roomId: string): string {
  const trimmed = roomId.trim();
  return trimmed.length > 0 ? trimmed : "ABCxyz";
}
