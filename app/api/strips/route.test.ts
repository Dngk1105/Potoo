import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const state = vi.hoisted(() => ({
  rooms: { data: null as unknown, error: null as unknown },
  roomMember: { data: null as unknown, error: null as unknown },
  sessions: { data: [] as unknown[], error: null as unknown },
  strips: { data: [] as unknown[], error: null as unknown },
  stripOwners: { data: [] as unknown[], error: null as unknown },
  rpc: vi.fn(),
  createSignedUrl: vi.fn(),
}));

/** Kind undefined: all of them. */
const stripsOf = vi.hoisted(() => (kind: unknown) => ({
  ...state.strips,
  data: (state.strips.data as { kind: string }[]).filter((row) => !kind || row.kind === kind),
}));
vi.mock("@/server/http/route-auth", () => ({
  withRouteAuth: (_req: NextRequest, fn: (context: unknown) => Promise<Response>) =>
    fn({
      user: { id: "user" },
      createAdminClient: () => ({
        from: (table: string) => {
          const filters: Record<string, unknown> = {};
          const chain: Record<string, unknown> = {};
          const rowsFor = () => {
            if (table === "rooms") return state.rooms;
            if (table === "sessions") return state.sessions;
            if (table === "strips") return stripsOf(filters.kind);
            if (table === "strip_owners") return state.stripOwners;
            return { data: [], error: null };
          };
          const singleFor = () => {
            if (table === "rooms") return state.rooms;
            if (table === "room_members") {
              const row = state.roomMember.data as { kicked_at?: string | null } | null;
              if (row && "kicked_at" in filters && filters.kicked_at === null && row.kicked_at) {
                return { data: null, error: null };
              }
              return state.roomMember;
            }
            return { data: null, error: null };
          };
          for (const name of ["select", "in", "order", "limit", "lt"]) chain[name] = () => chain;
          chain.eq = (column: string, value: unknown) => {
            filters[column] = value;
            return chain;
          };
          chain.is = (column: string, value: unknown) => {
            filters[column] = value;
            return chain;
          };
          chain.maybeSingle = () => Promise.resolve(singleFor());
          chain.then = (resolve: (value: unknown) => unknown) =>
            Promise.resolve(rowsFor()).then(resolve);
          return chain;
        },
        rpc: state.rpc,
        storage: { from: () => ({ createSignedUrl: state.createSignedUrl }) },
      }),
    }),
}));
import { GET } from "./route";

const id = "12345678-1234-1234-1234-123456789abc";
const privateFrameId = "aaaaaaaa-1234-4234-8234-123456789abc";
const allowedAssetId = "bbbbbbbb-1234-4234-8234-123456789abc";
const get = (query: string) => GET(new NextRequest(`https://example.test/api/strips${query}`));

beforeEach(() => {
  state.rooms = { data: { id, status: "open", ended_at: null }, error: null };
  state.roomMember = { data: null, error: null };
  state.sessions = { data: [], error: null };
  state.strips = { data: [], error: null };
  state.stripOwners = { data: [], error: null };
  state.rpc.mockReset();
  state.createSignedUrl.mockReset();
  state.createSignedUrl.mockImplementation(async (path: string) => ({
    data: { signedUrl: `https://signed.test/${path}` },
    error: null,
  }));
});

describe("list strips", () => {
  it("rejects a room id that is not a uuid", async () => {
    expect((await get("?roomId=nope")).status).toBe(400);
  });
  it("404s an unknown room", async () => {
    state.rooms = { data: null, error: null };
    expect((await get(`?roomId=${id}`)).status).toBe(404);
  });
  it("403s someone who was never in the room", async () => {
    expect((await get(`?roomId=${id}`)).status).toBe(403);
  });
  it("403s a blocked member who has no session strips", async () => {
    state.roomMember = {
      data: { user_id: "user", kicked_at: "2026-12-10T00:00:00Z" },
      error: null,
    };
    expect((await get(`?roomId=${id}`)).status).toBe(403);
  });
  it.each(["?limit=0", "?limit=101", "?limit=x", "?before=yesterday"])(
    "rejects %s",
    async (query) => {
      expect((await get(query)).status).toBe(400);
    },
  );
  it("lists the caller's personal strips", async () => {
    const response = await get("");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ strips: [] });
  });
  it("lists strips not saved yet before the saved ones, with when they go away", async () => {
    const strip = (name: string, kind: string, source: string | null, endedAt: string | null) => ({
      id: name,
      kind,
      session_id: "session",
      created_at: "2026-12-10T00:00:00Z",
      source_strip_id: source,
      canvas_json: {},
      sessions: { rooms: { ended_at: endedAt } },
    });
    state.strips = {
      data: [
        strip("copy", "personal", "copied", null),
        strip("copied", "shared", null, null),
        strip("ended", "shared", null, "2026-12-10T10:00:00Z"),
        strip("open", "shared", null, null),
      ],
      error: null,
    };
    state.stripOwners = {
      data: ["copy", "copied", "ended", "open"].map((name) => ({ strip_id: name })),
      error: null,
    };
    const body = (await (await get("")).json()) as {
      strips: { id: string; saved: boolean; expiresAt: string | null }[];
    };
    expect(body.strips.map(({ id: name, saved, expiresAt }) => [name, saved, expiresAt])).toEqual([
      ["ended", false, "2026-12-11T10:00:00.000Z"],
      ["open", false, null],
      ["copy", true, null],
    ]);
  });
  it("signs only assets allowed by can_use_asset", async () => {
    const forbiddenPath = `assets/victim/${privateFrameId}.png`;
    const allowedPath = `assets/friend/${allowedAssetId}.png`;
    state.strips = {
      data: [
        {
          id,
          kind: "personal",
          session_id: null,
          created_at: "2026-12-10T00:00:00Z",
          source_strip_id: null,
          canvas_json: {
            version: 1,
            frame: { overlay: forbiddenPath },
            decor: [{ kind: "sticker", asset: allowedPath }],
          },
        },
      ],
      error: null,
    };
    state.stripOwners = { data: [{ strip_id: id }], error: null };
    state.rpc.mockImplementation(async (_fn: string, args: { p_asset_id: string }) => ({
      data: args.p_asset_id === allowedAssetId,
      error: null,
    }));

    const response = await get("");
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      strips: { assetUrls: Record<string, string> }[];
    };
    expect(state.rpc).toHaveBeenCalledWith("can_use_asset", {
      p_asset_id: privateFrameId,
      p_user_id: "user",
    });
    expect(state.rpc).toHaveBeenCalledWith("can_use_asset", {
      p_asset_id: allowedAssetId,
      p_user_id: "user",
    });
    expect(state.createSignedUrl).not.toHaveBeenCalledWith(
      forbiddenPath,
      expect.anything(),
      expect.anything(),
    );
    expect(body.strips[0].assetUrls).toEqual({
      [allowedPath]: `https://signed.test/${allowedPath}`,
    });
  });
});
