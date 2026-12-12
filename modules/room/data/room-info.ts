import type { Db } from "@/core/db";
import { translate } from "@/core/i18n/translate";
import type { StripDoc, StripMode } from "@/modules/strip";
import { parseSettings, type RoomSettings } from "../logic/settings";

export type RoomMember = { userId: string; name: string };

export type RunningSession = { id: string; memberIds: string[] };

/** The room as the database has it. Everything the call and the lobby need to show. */
export type RoomInfo = {
  id: string;
  name: string;
  pin: string;
  hostId: string | null;
  status: "open" | "locked" | "editing" | "ended";
  frameId: string | null;
  themeId: string | null;
  mode: StripMode;
  boothVersion: number;
  stripDraft: StripDoc | null;
  settings: RoomSettings;
  /** Sessions that came out with a strip; `settings.maxSessions` counts these. */
  finishedSessions: number;
  /** The session being taken right now. */
  session: RunningSession | null;
  /** In joining order, host included, blocked people excluded. */
  members: RoomMember[];
  /** People waiting to be let in. Always empty for anyone but the host. */
  requests: RoomMember[];
};

type MemberRow = {
  user_id: string;
  display_name: string;
  profiles: { display_name: string; username: string } | null;
};

/** Null when the room does not exist or the signed-in user is not in it. Throws on a failed query. */
export async function fetchRoomInfo(client: Db, roomId: string): Promise<RoomInfo | null> {
  const [room, members, requests, sessions, finished, auth] = await Promise.all([
    client
      .from("rooms")
      .select(
        "id,name,pin,host_id,status,frame_id,theme_id,mode,booth_version,strip_draft,settings",
      )
      .eq("id", roomId)
      .maybeSingle(),
    client
      .from("room_members")
      .select("user_id,display_name,profiles(display_name,username)")
      .eq("room_id", roomId)
      .is("kicked_at", null)
      .order("created_at")
      .order("user_id")
      .overrideTypes<MemberRow[], { merge: false }>(),
    client
      .from("room_requests")
      .select("user_id,display_name")
      .eq("room_id", roomId)
      .order("created_at"),
    client
      .from("sessions")
      .select("id,session_members(user_id)")
      .eq("room_id", roomId)
      .eq("status", "running")
      // Sessions of the old screens have no draft.
      .not("strip_draft", "is", null)
      .limit(1),
    client
      .from("sessions")
      .select("id", { count: "exact", head: true })
      .eq("room_id", roomId)
      .eq("status", "done")
      .not("strip_draft", "is", null),
    client.auth.getClaims(),
  ]);
  if (room.error) throw room.error;
  if (members.error) throw members.error;
  if (requests.error) throw requests.error;
  if (sessions.error) throw sessions.error;
  if (finished.error) throw finished.error;
  if (auth.error) throw auth.error;
  const userId = auth.data?.claims.sub;
  if (!room.data || !members.data.some((member) => member.user_id === userId)) return null;

  const session = sessions.data[0];
  return {
    id: room.data.id,
    name: room.data.name,
    pin: room.data.pin,
    hostId: room.data.host_id,
    status: room.data.status as RoomInfo["status"],
    frameId: room.data.frame_id,
    themeId: room.data.theme_id,
    mode: room.data.mode as StripMode,
    boothVersion: room.data.booth_version,
    stripDraft: room.data.strip_draft as StripDoc | null,
    settings: parseSettings(room.data.settings),
    finishedSessions: finished.count ?? 0,
    session: session
      ? { id: session.id, memberIds: session.session_members.map(({ user_id }) => user_id) }
      : null,
    members: members.data.map(({ user_id, display_name, profiles }) => ({
      userId: user_id,
      name:
        display_name ||
        profiles?.display_name ||
        profiles?.username ||
        translate("room.defaults.member"),
    })),
    requests: requests.data.map(({ user_id, display_name }) => ({
      userId: user_id,
      name: display_name || translate("room.defaults.someone"),
    })),
  };
}
