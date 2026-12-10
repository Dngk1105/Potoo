import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const result = vi.hoisted(() => ({ rooms: { data: null as unknown, error: null as unknown } }));
vi.mock("../route-auth", () => ({
  withRouteAuth: (_req: NextRequest, fn: (context: unknown) => Promise<Response>) =>
    fn({
      user: { id: "user" },
      createAdminClient: () => ({
        from: (table: string) => {
          const chain: Record<string, unknown> = {};
          const done = () =>
            table === "rooms"
              ? Promise.resolve(result.rooms)
              : Promise.resolve({ data: [], error: null });
          for (const name of ["select", "eq", "in", "order", "limit"]) chain[name] = () => chain;
          chain.maybeSingle = () =>
            table === "rooms" ? done() : Promise.resolve({ data: null, error: null });
          chain.then = (resolve: (value: unknown) => unknown) => done().then(resolve);
          return chain;
        },
      }),
    }),
}));
import { GET } from "./route";

const id = "12345678-1234-1234-1234-123456789abc";
const get = (query: string) => GET(new NextRequest(`https://example.test/api/strips${query}`));

beforeEach(() => {
  result.rooms = { data: { id, status: "open", ended_at: null }, error: null };
});

describe("list strips", () => {
  it("rejects a room id that is not a uuid", async () => {
    expect((await get("?roomId=nope")).status).toBe(400);
  });
  it("404s an unknown room", async () => {
    result.rooms = { data: null, error: null };
    expect((await get(`?roomId=${id}`)).status).toBe(404);
  });
  it("403s someone who was never in the room", async () => {
    expect((await get(`?roomId=${id}`)).status).toBe(403);
  });
  it("lists the caller's personal strips", async () => {
    const response = await get("");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ strips: [] });
  });
});
