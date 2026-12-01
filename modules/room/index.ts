// Public API of modules/room. Other modules import only from this file.
export {
  ArchiveLobbyHub,
  ArchiveLobbyHubView,
  type ActiveRoomSummary,
  type ArchiveLobbyHubProps,
  type ArchiveLobbyHubViewProps,
} from "./archive-lobby-hub";
export { RoomQrCode, type RoomQrCodeProps } from "./qr-code-svg";
export { encodeQrMatrix, qrMatrixToSvgPath, type QrMatrix } from "./qr-code";
export {
  ROOM_MODE_SPECS,
  buildRoomEnterHref,
  buildRoomInviteUrl,
  createRoomAction,
  formatRoomPinDisplay,
  joinRoomAction,
  parseRoomJoinInput,
  parseRoomMode,
  resetMockRoomsForTest,
  resolveRoomLobbyPermissions,
  type CreateRoomOptions,
  type CreatedRoomInfo,
  type JoinRoomOptions,
  type JoinedRoomInfo,
  type ParsedRoomJoinPayload,
  type RoomActionErrorCode,
  type RoomActionResult,
  type RoomLobbyPermissions,
  type RoomModeSpec,
} from "./room-api";
export { getRoomBrowserAuthPort, hasPublicSupabaseConfig } from "./room-auth";

export { RoomLobbyFlow, type RoomLobbyFlowProps } from "./room-lobby-flow";
export { LobbyFrameStep, type LobbyFrameStepProps } from "./frame-step";
export { BoothCaptureStep, type BoothCaptureStepProps } from "./booth-step";
export { StripResultStep, type StripResultStepProps } from "./result-step";
export {
  FrameLayoutThumbnail,
  StripPreview,
  type FrameLayoutThumbnailProps,
  type StripPreviewProps,
} from "./strip-preview";
export {
  getMockRoomHostIdentity,
  getMockRoomMetadata,
  kickMockRoomParticipant,
  resetMockRoomStore,
  setMockRoomHostIdentity,
  setMockRoomLocked,
  setMockRoomMetadata,
  subscribeMockRoomMetadata,
  updateMockRoomMetadata,
  type MockRoomMetadata,
} from "./mock-room-store";
export {
  BOOTH_EFFECTS,
  ROOM_FLOW_STEPS,
  ROOM_FRAME_PRESETS,
  canEnterResultStep,
  canKickTargetParticipant,
  formatRoomCode,
  getNextRoomStep,
  getPreviousRoomStep,
  getRoomFramePreset,
  isEffectSelectable,
  normalizeParticipantRole,
  normalizeRoomFlowStep,
  normalizeRoomMode,
  resolveCameraErrorReason,
  resolveRoomPermissions,
  type ActiveCountdownState,
  type BoothEffectId,
  type BoothEffectOption,
  type CapturedShot,
  type FrameLayoutKind,
  type RoomFlowStep,
  type RoomFramePreset,
  type RoomMode,
  type RoomPermissions,
} from "./types";
