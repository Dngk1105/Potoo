import { afterEach, expect, it, vi } from "vitest";
import { roomClient } from "./room-client";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("records the join request without copying its body or URL to telemetry", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ roomId: "12345678-1234-4234-8234-123456789abc" }))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetch);
  expect((await roomClient.join("private-room", "private-name")).ok).toBe(true);
  const telemetry = fetch.mock.calls[1];
  expect(telemetry[0]).toBe("/api/performance/request");
  const body = JSON.parse(telemetry[1].body);
  expect(body).toEqual({
    operation: "room_join",
    outcome: "ok",
    clientTotalMs: expect.any(Number),
  });
});

it.each([
  [new DOMException("cancelled", "AbortError"), "cancelled"],
  [new TypeError("body interrupted"), "network_error"],
] as const)("records a failed body read as %s", async (cause, outcome) => {
  const response = new Response(null, {
    status: 200,
    headers: { "Server-Timing": "server;dur=10" },
  });
  vi.spyOn(response, "json").mockRejectedValue(cause);
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(response)
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetch);
  expect((await roomClient.join("private-room", "private-name")).ok).toBe(false);
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({
    operation: "room_join",
    outcome,
    clientTotalMs: expect.any(Number),
    serverTotalMs: 10,
  });
});

it.each([
  [400, "http_4xx"],
  [503, "http_5xx"],
] as const)("retains HTTP %i when the error body cannot be read", async (status, outcome) => {
  const response = new Response(null, { status });
  vi.spyOn(response, "json").mockRejectedValue(new TypeError("body interrupted"));
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(response)
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetch);
  expect((await roomClient.join("private-room", "private-name")).ok).toBe(false);
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({
    operation: "room_join",
    outcome,
    clientTotalMs: expect.any(Number),
  });
});

it("records invalid successful JSON as a response error", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      new Response("not json", { status: 200, headers: { "Server-Timing": "server;dur=10" } }),
    )
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetch);
  expect((await roomClient.join("private-room", "private-name")).ok).toBe(false);
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({
    operation: "room_join",
    outcome: "response_error",
    clientTotalMs: expect.any(Number),
    serverTotalMs: 10,
  });
});

it.each([
  null,
  {},
  { roomId: "not-a-uuid" },
  { roomId: "12345678-1234-4234-8234-123456789abc", pending: "yes" },
])("rejects a successful join response with invalid data: %j", async (body) => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json(body))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetch);
  expect((await roomClient.join("private-room", "private-name")).ok).toBe(false);
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toMatchObject({
    operation: "room_join",
    outcome: "response_error",
  });
});

it("rejects a successful session response without a valid session ID", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ sessionId: "invalid" }))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetch);
  expect(
    (await roomClient.startSession("private-room", { boothVersion: 1, memberIds: [] })).ok,
  ).toBe(false);
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toMatchObject({
    operation: "session_start",
    outcome: "response_error",
  });
});

it("records network errors without changing the room result", async () => {
  const fetch = vi
    .fn()
    .mockRejectedValueOnce(new Error("private error detail"))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetch);
  expect(
    (
      await roomClient.startSession("private-room", {
        boothVersion: 1,
        memberIds: ["private-user"],
      })
    ).ok,
  ).toBe(false);
  const body = JSON.parse(fetch.mock.calls[1][1].body);
  expect(body).toEqual({
    operation: "session_start",
    outcome: "network_error",
    clientTotalMs: expect.any(Number),
  });
});
