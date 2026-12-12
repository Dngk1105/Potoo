import { beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

type Call = { table: string; action: string; filters: Record<string, unknown> };

const state = vi.hoisted(() => ({ removed: null as unknown, calls: [] as unknown[] }));
vi.mock("@/server/http/route-auth", () => ({
  withRouteAuth: (_request: NextRequest, run: (context: unknown) => Promise<Response>) =>
    run({ user: { id: "user" }, createAdminClient: () => ({ from: query }) }),
}));

function query(table: string) {
  const call: Call = { table, action: "", filters: {} };
  state.calls.push(call);
  const chain = {
    delete: () => start("delete"),
    update: () => start("update"),
    eq(column: string, value: unknown) {
      call.filters[column] = value;
      return chain;
    },
    select: () => chain,
    maybeSingle: async () => ({ data: state.removed, error: null }),
    then: (resolve: (value: unknown) => unknown) => resolve({ error: null }),
  };
  function start(action: string) {
    call.action = action;
    return chain;
  }
  return chain;
}

import { DELETE } from "./route";

const id = "12345678-1234-1234-1234-123456789abc";
const remove = (stripId: string) =>
  DELETE(new NextRequest(`https://example.test/api/strips/${stripId}`, { method: "DELETE" }), {
    params: Promise.resolve({ stripId }),
  });

beforeEach(() => {
  state.removed = null;
  state.calls = [];
});

it("rejects an id that is not a uuid", async () => {
  expect((await remove("nope")).status).toBe(400);
  expect(state.calls).toEqual([]);
});

it("deletes only the caller's own copy", async () => {
  expect((await remove(id)).status).toBe(404);
  expect(state.calls).toEqual([
    { table: "strips", action: "delete", filters: { id, kind: "personal", created_by: "user" } },
  ]);
});

it("hides the group's strip it came from, from the caller alone", async () => {
  state.removed = { source_strip_id: "source" };
  expect((await remove(id)).status).toBe(200);
  expect(state.calls[1]).toEqual({
    table: "strip_owners",
    action: "update",
    filters: { strip_id: "source", user_id: "user" },
  });
});
