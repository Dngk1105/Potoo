// Public API of modules/room. Other modules import only from this file.
export { fetchRoomInfo, type RoomInfo, type RoomMember } from "./data/room-info";
export { roomClient, type RoomResult } from "./data/room-client";
export { isReady } from "./logic/presence";
export type { RoomConnection } from "./state/room-connection";
export { RoomProvider, useRoom, type RoomProviderProps } from "./state/room-provider";
export { CallDock } from "./ui/call-dock";
export { DeviceButtons } from "./ui/device-buttons";
export { InviteDialog } from "./ui/invite-dialog";
export { LeaveRoomButton } from "./ui/leave-room";
export { JoinRequests } from "./ui/join-requests";
export { NewRoomScreen } from "./ui/new-room-screen";
export { PrejoinScreen } from "./ui/prejoin-screen";
export { CallGate } from "./ui/call-gate";
export {
  ParticipantTile,
  useParticipantLabel,
  type ParticipantTileProps,
} from "./ui/participant-tile";
export {
  ArchiveLobbyHub,
  ArchiveLobbyHubView,
  type ActiveRoomSummary,
  type ArchiveLobbyHubProps,
  type ArchiveLobbyHubViewProps,
} from "./archive-lobby-hub";
export { MIN_QR_QUIET_ZONE, RoomQrCode, type RoomQrCodeProps } from "./qr-code-svg";
export { computeQrFormatBits, encodeQrMatrix, qrMatrixToSvgPath, type QrMatrix } from "./qr-code";
export {
  ROOM_MAX_PARTICIPANTS,
  ROOM_MAX_SESSIONS_OPTIONS,
  ROOM_MODE_SPECS,
  buildRoomEnterHref,
  buildRoomInviteUrl,
  createRoomAction,
  endRoomAction,
  endSessionAction,
  fetchLiveKitTokenAction,
  formatRoomPinDisplay,
  isRoomUuid,
  joinRoomAction,
  kickParticipantAction,
  leaveRoomAction,
  parseRoomJoinInput,
  parseRoomMode,
  resolveRoomLobbyPermissions,
  selectShotSessionAction,
  toggleRoomLockAction,
  transferHostAction,
  updateRoomSettingsAction,
  type CreateRoomOptions,
  type CreatedRoomInfo,
  type JoinedRoomInfo,
  type LiveKitTokenInfo,
  type ParsedRoomJoinPayload,
  type PatchRoomResult,
  type RoomActionErrorCode,
  type RoomActionResult,
  type RoomApiFetchOptions,
  type RoomLobbyPermissions,
  type RoomMaxSessionsOption,
  type RoomModeSpec,
} from "./room-api";
export { getRoomBrowserAuthPort, hasPublicSupabaseConfig } from "./room-auth";

export {
  RoomLobbyFlow,
  mergeStableRemoteVideoTracks,
  type RoomLobbyFlowProps,
  type RoomStatusValue,
} from "./room-lobby-flow";
export {
  VIRTUAL_CAMERA_DEFAULT_FPS,
  VIRTUAL_CAMERA_DEFAULT_HEIGHT,
  VIRTUAL_CAMERA_DEFAULT_WIDTH,
  canUseVirtualTestCamera,
  createVirtualCameraStream,
  hashIdentityToHue,
  type VirtualCameraHandle,
  type VirtualCameraOptions,
} from "./virtual-camera";
export { LobbyStep, type LobbyStepProps } from "./lobby-step";
export { WaitingRoomScreen, type WaitingRoomScreenProps } from "./waiting-room-screen";
export { LobbyFrameStep, type LobbyFrameStepProps } from "./frame-step";
export {
  BoothCaptureStep,
  syncRemoteVideoAttachment,
  type BoothCaptureStepProps,
  type RemoteVideoAttachment,
} from "./booth-step";
export {
  StripResultStep,
  type SessionStripDecision,
  type StripResultStepProps,
} from "./result-step";
export {
  CameraPermissionDialog,
  CameraPermissionDialogBody,
  type CameraPermissionDialogProps,
} from "./camera-permission-dialog";
export {
  FrameLayoutThumbnail,
  StripPreview,
  type FrameLayoutThumbnailProps,
  type StripPreviewProps,
} from "./strip-preview";
export {
  admitMockRoomParticipant,
  bumpMockRoomReadyReset,
  getMockRoomHostIdentity,
  getMockRoomMetadata,
  kickMockRoomParticipant,
  resetMockRoomStore,
  setMockRoomCamEnabled,
  setMockRoomCompletedSessions,
  setMockRoomEffectId,
  setMockRoomFlowStep,
  setMockRoomFrameId,
  setMockRoomHostIdentity,
  setMockRoomLocked,
  setMockRoomMaxSessions,
  setMockRoomMetadata,
  setMockRoomMode,
  setMockRoomReady,
  setMockRoomShotSync,
  subscribeMockRoomMetadata,
  updateMockRoomMetadata,
  type MockRoomMetadata,
} from "./mock-room-store";
export {
  BOOTH_EFFECTS,
  MAX_ROOM_PARTICIPANTS,
  ROOM_FLOW_STEPS,
  ROOM_FRAME_PRESETS,
  appendCapturedShot,
  applyFrameChangeToShots,
  applyRemoteShotSync,
  canAdmitMoreParticipants,
  canEnterResultStep,
  canHostStartCapture,
  canKickTargetParticipant,
  canStartNextSession,
  computeBoothCameraGrid,
  detectNewlyJoinedParticipantIds,
  filterBoothGridParticipants,
  formatRoomCode,
  getAllowedFramePresets,
  getNextRoomStep,
  getPreviousRoomStep,
  getRemainingSessions,
  getRoomFramePreset,
  getRoundCountForFrame,
  isBoothEffectId,
  isEffectSelectable,
  isFrameAllowedForParticipantCount,
  isFrameLayoutKind,
  isParticipantAdmitted,
  isRoomMode,
  mergeMonotonicRoomSyncSettings,
  mergeRoomSettingsForPatch,
  normalizeFrameLayoutKind,
  normalizeParticipantRole,
  normalizeRoomFlowStep,
  normalizeRoomMode,
  parseRoomSyncSettings,
  partitionRoomParticipants,
  resetReadyMapForParticipants,
  resolveCameraErrorReason,
  resolveRoomPermissions,
  resolveStepAfterRemoteShotSync,
  resolveValidFrameForParticipantCount,
  retakeAllCapturedShots,
  sanitizeRoomSettingsRecord,
  undoLastCapturedShot,
  type ActiveCountdownState,
  type BoothCameraGridLayout,
  type BoothCameraGridTile,
  type BoothEffectId,
  type BoothEffectOption,
  type CapturedShot,
  type CapturedShotTile,
  type FrameLayoutKind,
  type RoomFlowStep,
  type RoomFramePreset,
  type RoomMode,
  type RoomPermissions,
  type RoomShotSyncAction,
  type RoomSyncSettings,
  type ShotHistoryState,
} from "./types";
