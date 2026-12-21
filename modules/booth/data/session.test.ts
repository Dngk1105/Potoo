import { afterEach, expect, it, vi } from "vitest";
import type { Db } from "@/core/db";
import { fetchSession } from "./session";

afterEach(() => vi.unstubAllGlobals());

function clientWith(results: Record<string, unknown>): Db {
  return {
    from(table: string) {
      const query = {
        select: () => query,
        eq: () => query,
        single: () =>
          Object.assign(Promise.resolve(results[table]), {
            overrideTypes: () => Promise.resolve(results[table]),
          }),
      };
      return query;
    },
  } as unknown as Db;
}

it("observes direct session and strip reads without transmitting identifiers", async () => {
  const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetch);
  const client = clientWith({
    sessions: {
      status: 200,
      error: null,
      data: {
        id: "private-session",
        status: "done",
        rounds: 1,
        strip_draft: {},
        session_members: [],
        shots: [],
      },
    },
    strips: { status: 200, error: null, data: { id: "private-strip", canvas_json: {} } },
  });
  expect((await fetchSession(client, "private-session")).stripId).toBe("private-strip");
  expect(fetch).toHaveBeenCalledTimes(2);
  const payloads = fetch.mock.calls.map(([, options]) => JSON.parse(options.body));
  expect(payloads).toEqual([
    { operation: "session_read", outcome: "ok", clientTotalMs: expect.any(Number) },
    { operation: "strip_read", outcome: "ok", clientTotalMs: expect.any(Number) },
  ]);
});

it.each(["sessions", "strips"])(
  "records an empty successful %s response as an error",
  async (table) => {
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetch);
    const client = clientWith({
      sessions:
        table === "sessions"
          ? { status: 200, error: null, data: null }
          : {
              status: 200,
              error: null,
              data: {
                id: "private-session",
                status: "done",
                rounds: 1,
                strip_draft: {},
                session_members: [],
                shots: [],
              },
            },
      strips: { status: 200, error: null, data: null },
    });
    await expect(fetchSession(client, "private-session")).rejects.toThrow();
    const payloads = fetch.mock.calls.map(([, options]) => JSON.parse(options.body));
    expect(payloads.at(-1)).toEqual({
      operation: table === "sessions" ? "session_read" : "strip_read",
      outcome: "response_error",
      clientTotalMs: expect.any(Number),
    });
  },
);

it("records a direct network failure without changing the thrown error", async () => {
  const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetch);
  const error = { message: "private detail" };
  const client = clientWith({ sessions: { status: 0, data: null, error } });
  await expect(fetchSession(client, "private-session")).rejects.toBe(error);
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
    operation: "session_read",
    outcome: "network_error",
    clientTotalMs: expect.any(Number),
  });
});
