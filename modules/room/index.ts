// Public API of modules/room. Other modules import only from this file.
export { fetchRoomInfo, type RoomInfo, type RoomMember } from "./data/room-info";
export { roomClient, type RoomResult } from "./data/room-client";
export { isReady, wantsAgain } from "./logic/presence";
export type { RoomConnection } from "./state/room-connection";
export { RoomProvider, useRoom, type RoomProviderProps } from "./state/room-provider";
export { personFill, personTone } from "./logic/person-tone";
export { CallStatus, RejoinButton, RoomHeader } from "./ui/room-header";
export { ROOM_BAR_BUTTON, ROOM_BAR_LABEL, RoomBar, type RoomBarProps } from "./ui/room-bar";
export { CallDock } from "./ui/call-dock";
export { DeviceButtons } from "./ui/device-buttons";
export { InviteDialog, InviteSeat } from "./ui/invite-dialog";
export { LeaveRoomButton } from "./ui/leave-room";
export { JoinRequests } from "./ui/join-requests";
export { NewRoomScreen } from "./ui/new-room-screen";
export { PrejoinScreen } from "./ui/prejoin-screen";
export { CallGate } from "./ui/call-gate";
export {
  ParticipantTags,
  ParticipantTile,
  useParticipantLabel,
  type ParticipantTileProps,
} from "./ui/participant-tile";
export { isRoomUuid } from "./logic/join-input";
export { CallDeviceErrors } from "./ui/device-error-dialog";
