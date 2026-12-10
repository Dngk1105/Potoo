import type { SupabaseClient } from "@supabase/supabase-js";
import { applyLooks, shotKey, type ShotLook, type StripDoc } from "@/modules/strip";
import type { BoothSession } from "../logic/stage";

/** The mask is kept next to the shot (shot_path_of_file in the database). */
export const maskPath = (shotPath: string) => shotPath.replace(/\.jpg$/, ".mask.png");

const URL_SECONDS = 60 * 60;

export type LoadedSession = BoothSession & {
  /** Storage paths, in the order of `shots`. */
  paths: string[];
  /** The finished strip. */
  stripId: string | null;
};

type Row = {
  id: string;
  status: BoothSession["status"];
  rounds: number;
  strip_draft: StripDoc;
  session_members: { user_id: string }[];
  shots: { user_id: string; round: number; storage_path: string; look: ShotLook | null }[];
};

async function fetchFinished(client: SupabaseClient, sessionId: string) {
  const { data, error } = await client
    .from("strips")
    .select("id,canvas_json")
    .eq("session_id", sessionId)
    .eq("kind", "shared")
    .single();
  if (error) throw error;
  return { stripId: data.id as string, doc: data.canvas_json as StripDoc };
}

/** Throws when the server does not answer or the session is not visible to the user. */
export async function fetchSession(client: SupabaseClient, id: string): Promise<LoadedSession> {
  const { data, error } = await client
    .from("sessions")
    .select(
      "id,status,rounds,strip_draft,session_members(user_id),shots(user_id,round,storage_path,look)",
    )
    .eq("id", id)
    .single()
    .overrideTypes<Row, { merge: false }>();
  if (error) throw error;
  const finished = data.status === "done" ? await fetchFinished(client, id) : null;
  const looks = new Map(
    data.shots.map(({ user_id, round, look }) => [shotKey({ userId: user_id, round }), look]),
  );
  return {
    id: data.id,
    status: data.status,
    rounds: data.rounds,
    memberIds: data.session_members.map(({ user_id }) => user_id),
    doc: finished?.doc ?? applyLooks(data.strip_draft, (shot) => looks.get(shotKey(shot))),
    shots: data.shots.map(({ user_id, round }) => ({ userId: user_id, round })),
    paths: data.shots.map(({ storage_path }) => storage_path),
    stripId: finished?.stripId ?? null,
  };
}

/** Addresses to show shots with, by path. Those that fail are left out. */
export async function fetchShotUrls(
  client: SupabaseClient,
  paths: string[],
): Promise<Record<string, string>> {
  const { data, error } = await client.storage.from("media").createSignedUrls(paths, URL_SECONDS);
  if (error) throw error;
  return Object.fromEntries(
    data.flatMap(({ path, signedUrl }) => (path && signedUrl ? [[path, signedUrl]] : [])),
  );
}

export async function saveStrip(stripId: string): Promise<boolean> {
  const response = await fetch(`/api/strips/${stripId}/save`, { method: "POST" }).catch(() => null);
  // 409: already this person's own copy.
  return response !== null && (response.ok || response.status === 409);
}

/** Host only. */
export async function cancelSession(sessionId: string): Promise<boolean> {
  const response = await fetch(`/api/sessions/${sessionId}/end`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  }).catch(() => null);
  return response?.ok ?? false;
}
