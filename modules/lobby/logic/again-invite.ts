import type { RoomPresence } from "@/core/contracts";
import { translate } from "@/core/i18n/translate";
import { isReady, wantsAgain, type RoomMember } from "@/modules/room";

/** Other people still in the booth who already pressed "Chụp lại". */
export function againRequesters(
  members: readonly RoomMember[],
  presence: Readonly<Record<string, RoomPresence>>,
  boothVersion: number,
  selfId: string,
): RoomMember[] {
  return members.filter(
    ({ userId }) => userId !== selfId && wantsAgain(presence[userId], boothVersion),
  );
}

/** Popup title shown to someone in the lobby when the booth wants another session. */
export function againInviteText(names: readonly string[]): string {
  return translate("lobby.againInvite.text", { names: names.join(", ") });
}

/**
 * Who the host is still waiting on before starting from the lobby. Someone still in the booth who
 * pressed "Chụp lại" already agreed and counts as READY.
 */
export function lobbyWaitingFor(
  members: readonly RoomMember[],
  online: ReadonlySet<string>,
  presence: Readonly<Record<string, RoomPresence>>,
  boothVersion: number,
): RoomMember[] {
  return members.filter(({ userId }) => {
    const here = presence[userId];
    return !online.has(userId) || !(isReady(here, boothVersion) || wantsAgain(here, boothVersion));
  });
}
