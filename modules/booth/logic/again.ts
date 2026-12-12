import type { FrameManifest, RoomPresence } from "@/core/contracts";
import { translate } from "@/core/i18n/translate";
import { isReady, wantsAgain, type RoomMember } from "@/modules/room";
import { fitDraft, type StripDoc, type StripMode } from "@/modules/strip";

/**
 * Who still has to say yes to another session. A person in the booth says it with "Chụp lại"; one
 * who went back to the lobby (or joined late) says it with READY.
 */
export function waitingForAgain(
  members: readonly RoomMember[],
  online: ReadonlySet<string>,
  presence: Readonly<Record<string, RoomPresence>>,
  boothVersion: number,
): RoomMember[] {
  return members.filter(({ userId }) => {
    const here = presence[userId];
    return !online.has(userId) || !(wantsAgain(here, boothVersion) || isReady(here, boothVersion));
  });
}

/** Another session is allowed unless `maxSessions` has been reached. */
export function canShootAgain(finishedSessions: number, maxSessions: number | null): boolean {
  return maxSessions === null || finishedSessions < maxSessions;
}

/** What a waiting member sees under "Chụp lại": who is still missing, or the host in the lobby. */
export function againStatusMessage({
  hostId,
  presence,
  waiting,
}: {
  hostId: string | null;
  presence: Readonly<Record<string, RoomPresence>>;
  waiting: readonly RoomMember[];
}): string | null {
  if (waiting.length > 0)
    return translate("booth.againStatus.waitingFor", {
      names: waiting.map(({ name }) => name).join(", "),
    });
  if (hostId && presence[hostId]?.place !== "booth")
    return translate("booth.againStatus.waitingHost");
  return null;
}

export type AgainDraftPlan =
  { kind: "same"; doc: StripDoc } | { kind: "refit"; doc: StripDoc } | { kind: "incompatible" };

/** Checks whether the saved draft still fits the current room members, refits it, or rejects. */
export function prepareAgainDraft(
  saved: StripDoc | null,
  frame: FrameManifest,
  memberIds: readonly string[],
  mode: StripMode,
): AgainDraftPlan {
  const fitted = fitDraft(saved, frame, memberIds, mode);
  if (!fitted) return { kind: "incompatible" };
  return fitted === saved ? { kind: "same", doc: fitted } : { kind: "refit", doc: fitted };
}
