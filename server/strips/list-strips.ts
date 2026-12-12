import "server-only";

import type { Db } from "@/core/db";
import { error as fail, uuid } from "../http";

const DAY_MS = 24 * 60 * 60 * 1000;
const URL_SECONDS = 60 * 60;
const THUMB_WIDTH = 480;

type Admin = Db;
/** `full`: full-size shots instead of thumbnails. */
type Query = {
  roomId: string | null;
  only: string | null;
  full: boolean;
  /** How many saved strips, and from when back. Not for a room. */
  page: Page;
};
type Page = { limit: number; before: string | null };
type Loaded = LoadedRow[] | Response;
/** `only`: just this strip, whatever the page. */
type OwnQuery = Page & { only: string | null };
type StripRow = {
  id: string;
  kind: string;
  session_id: string | null;
  canvas_json: unknown;
  created_at: string;
  source_strip_id: string | null;
  theme_id: string | null;
};
/** `endedAt`: when the room the strip was taken in ended. */
type LoadedRow = StripRow & { endedAt: string | null };

/**
 * Asset paths named in a strip document (frame overlay, scenes, stickers). People write these
 * documents themselves, so only asset files are signed: never somebody else's shot.
 */
function assetPaths(doc: unknown): string[] {
  const out = new Set<string>();
  const d = doc as {
    frame?: { overlay?: unknown };
    slots?: { scene?: { background?: unknown; foreground?: unknown } | null }[];
    decor?: { kind?: unknown; asset?: unknown }[];
  } | null;
  const add = (value: unknown) => {
    if (typeof value === "string" && /^assets\/[\w/-]+\.\w+$/.test(value)) out.add(value);
  };
  add(d?.frame?.overlay);
  d?.slots?.forEach((slot) => {
    add(slot.scene?.background);
    add(slot.scene?.foreground);
  });
  d?.decor?.forEach((item) => item.kind === "sticker" && add(item.asset));
  return [...out];
}

function assetIdOf(path: string): string | null {
  const parts = path.split("/");
  if (parts.length !== 3 || parts[0] !== "assets") return null;
  const base = parts[2].split(".")[0] ?? "";
  return uuid(base) ? base.toLowerCase() : null;
}

function assetAccess(admin: Admin, userId: string) {
  const cache = new Map<string, Promise<boolean>>();
  return (path: string): Promise<boolean> => {
    const assetId = assetIdOf(path);
    if (!assetId) return Promise.resolve(false);
    const hit = cache.get(assetId);
    if (hit) return hit;
    const pending = Promise.resolve(
      admin.rpc("can_use_asset", { p_asset_id: assetId, p_user_id: userId }),
    ).then(({ data, error }) => !error && data === true);
    cache.set(assetId, pending);
    return pending;
  };
}

async function sign(admin: Db, path: string, thumb: boolean): Promise<string | undefined> {
  const bucket = admin.storage.from("media");
  const options = thumb
    ? { transform: { width: THUMB_WIDTH, resize: "contain" as const } }
    : undefined;
  const first = await bucket.createSignedUrl(path, URL_SECONDS, options);
  if (first.data?.signedUrl) return first.data.signedUrl;
  // Image resizing may be off (local Supabase); fall back to the original file.
  if (thumb) return (await bucket.createSignedUrl(path, URL_SECONDS)).data?.signedUrl;
  return undefined;
}

const COLUMNS = "id,kind,session_id,canvas_json,created_at,source_strip_id,theme_id";
const unavailable = () => fail(503, "SERVICE_UNAVAILABLE", "Service unavailable");

/** Strips of a room. Someone who left still sees the strips they were in; a stranger sees nothing. */
async function loadRoom(admin: Admin, userId: string, roomId: string): Promise<Loaded> {
  const room = await admin.from("rooms").select("id,ended_at").eq("id", roomId).maybeSingle();
  if (room.error) return unavailable();
  if (!room.data) return fail(404, "NOT_FOUND", "Not found");
  const sessions = await admin.from("sessions").select("id").eq("room_id", roomId);
  if (sessions.error) return unavailable();
  const sessionIds = (sessions.data ?? []).map((s) => s.id);
  const [member, past] = await Promise.all([
    admin
      .from("room_members")
      .select("user_id")
      .eq("room_id", roomId)
      .eq("user_id", userId)
      .is("kicked_at", null)
      .maybeSingle(),
    sessionIds.length
      ? admin
          .from("session_members")
          .select("user_id")
          .in("session_id", sessionIds)
          .eq("user_id", userId)
          .limit(1)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (member.error || past.error) return unavailable();
  if (!member.data && !past.data?.length) return fail(403, "FORBIDDEN", "Forbidden");
  if (!sessionIds.length) return [];
  const strips = await admin
    .from("strips")
    .select(COLUMNS)
    .in("session_id", sessionIds)
    .eq("kind", "shared")
    .order("created_at", { ascending: false });
  if (strips.error) return unavailable();
  const endedAt = room.data.ended_at;
  return (strips.data ?? []).map((row) => ({ ...row, endedAt }));
}

async function loadPersonal(admin: Admin, userId: string, query: OwnQuery): Promise<Loaded> {
  const { limit, before, only } = query;
  let saved = admin
    .from("strips")
    .select(COLUMNS)
    .eq("kind", "personal")
    .eq("created_by", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (only) saved = saved.eq("id", only);
  else if (before) saved = saved.lt("created_at", before);
  const strips = await saved;
  if (strips.error) return unavailable();
  return (strips.data ?? []).map((row) => ({ ...row, endedAt: null }));
}

/** Strips of the group with the caller in them, whatever became of the room. */
async function loadShared(admin: Admin, userId: string, query: OwnQuery): Promise<Loaded> {
  let shared = admin
    .from("strips")
    .select(`${COLUMNS},strip_owners!inner(user_id,hidden_at),sessions(rooms(ended_at))`)
    .eq("kind", "shared")
    .eq("strip_owners.user_id", userId)
    .is("strip_owners.hidden_at", null)
    .order("created_at", { ascending: false })
    .limit(100);
  if (query.only) shared = shared.eq("id", query.only);
  const strips = await shared;
  if (strips.error) return unavailable();
  return strips.data.map((row) => ({ ...row, endedAt: row.sessions?.rooms?.ended_at ?? null }));
}

/** The caller's saved strips, and those they could still save. */
async function loadOwn(admin: Admin, userId: string, query: OwnQuery): Promise<Loaded> {
  const saved = await loadPersonal(admin, userId, query);
  // The first page has all of those not saved yet.
  if (saved instanceof Response || query.before) return saved;
  const shared = await loadShared(admin, userId, query);
  if (shared instanceof Response) return shared;
  const copies = await ownership(
    admin,
    userId,
    shared.map((row) => row.id),
  );
  if (!copies) return unavailable();
  return [...shared.filter((row) => !copies.saved.has(row.id)), ...saved];
}

/** Which of the strips the caller is in, and which they already saved a copy of. */
async function ownership(admin: Admin, userId: string, ids: string[]) {
  if (!ids.length) return { mine: new Set<string>(), saved: new Set<string>() };
  const [owners, copies] = await Promise.all([
    admin.from("strip_owners").select("strip_id").eq("user_id", userId).in("strip_id", ids),
    admin
      .from("strips")
      .select("source_strip_id")
      .eq("kind", "personal")
      .eq("created_by", userId)
      .in("source_strip_id", ids),
  ]);
  if (owners.error || copies.error) return null;
  return {
    mine: new Set((owners.data ?? []).map((o) => o.strip_id)),
    saved: new Set((copies.data ?? []).map((c) => c.source_strip_id)),
  };
}

/** shot id -> storage path, for the strips given. */
async function shotPaths(admin: Admin, stripIds: string[]) {
  const byStrip = new Map<string, { id: string; path: string }[]>();
  if (!stripIds.length) return byStrip;
  const links = await admin
    .from("strip_shots")
    .select("strip_id,shots(id,storage_path)")
    .in("strip_id", stripIds);
  if (links.error) return null;
  for (const link of links.data ?? []) {
    const shot = link.shots as unknown as { id: string; storage_path: string } | null;
    if (shot)
      byStrip.set(link.strip_id, [
        ...(byStrip.get(link.strip_id) ?? []),
        { id: shot.id, path: shot.storage_path },
      ]);
  }
  return byStrip;
}

/**
 * Strips of a room, newest first; or without a room the caller's own: those not saved yet, then the
 * saved ones. A strip the caller is not in comes back with `mine: false` and no content.
 */
export async function listStrips(
  admin: Admin,
  userId: string,
  { roomId, only, full, page }: Query,
) {
  const loaded = roomId
    ? await loadRoom(admin, userId, roomId)
    : await loadOwn(admin, userId, { ...page, only: only?.toLowerCase() ?? null });
  if (loaded instanceof Response) return loaded;
  const rows = only ? loaded.filter((r) => r.id === only.toLowerCase()) : loaded;
  const owned = await ownership(
    admin,
    userId,
    rows.map((r) => r.id),
  );
  if (!owned) return unavailable();
  const shots = await shotPaths(
    admin,
    rows.filter((r) => owned.mine.has(r.id)).map((r) => r.id),
  );
  if (!shots) return unavailable();

  const canUseAsset = assetAccess(admin, userId);
  const urlCache = new Map<string, Promise<string | undefined>>();
  const urlOf = (path: string, thumbSize: boolean) => {
    const key = `${thumbSize ? "t" : "f"}:${path}`;
    if (!urlCache.has(key)) urlCache.set(key, sign(admin, path, thumbSize));
    return urlCache.get(key)!;
  };

  const strips = await Promise.all(
    rows.map(async (row) => {
      const base = {
        id: row.id,
        kind: row.kind,
        createdAt: row.created_at,
        themeId: row.theme_id,
        mine: owned.mine.has(row.id),
        saved: row.kind === "personal" || owned.saved.has(row.id),
        // Unsaved strips of an ended room go 24 hours after the room ended.
        expiresAt:
          row.kind === "shared" && row.endedAt
            ? new Date(new Date(row.endedAt).getTime() + DAY_MS).toISOString()
            : null,
      };
      if (!base.mine) return base;
      const shotUrls: Record<string, string> = {};
      const maskUrls: Record<string, string> = {};
      const assetUrls: Record<string, string> = {};
      const isShared = (row.canvas_json as { mode?: unknown } | null)?.mode === "shared";
      await Promise.all([
        ...(shots.get(row.id) ?? []).map(async ({ id, path }) => {
          const url = await urlOf(path, !full);
          if (url) shotUrls[id] = url;
          const mask = isShared && (await urlOf(path.replace(/\.jpg$/, ".mask.png"), false));
          if (mask) maskUrls[id] = mask;
        }),
        ...assetPaths(row.canvas_json).map(async (path) => {
          if (!(await canUseAsset(path))) return;
          const url = await urlOf(path, false);
          if (url) assetUrls[path] = url;
        }),
      ]);
      return { ...base, doc: row.canvas_json, shotUrls, maskUrls, assetUrls };
    }),
  );
  return strips;
}
