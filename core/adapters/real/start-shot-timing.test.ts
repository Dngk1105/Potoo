import { afterEach, expect, it, vi } from "vitest";
import { createStartShotHttp } from "./start-shot-http";

const id = "12345678-1234-4234-8234-123456789abc";
const payload = { sessionId: id, requestId: id, round: 0, delayMs: 1000 };

afterEach(() => vi.unstubAllGlobals());

it("records round duration and server phases without copying request details", async () => {
  const telemetry = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", telemetry);
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValue(
      Response.json(
        { envelope: "private-envelope" },
        { headers: { "Server-Timing": "server;dur=20, db;dur=10" } },
      ),
    );
  await expect(createStartShotHttp(fetcher).issueStartShot(id, payload)).resolves.toBe(
    "private-envelope",
  );
  expect(JSON.parse(telemetry.mock.calls[0][1].body)).toEqual({
    operation: "round_start",
    outcome: "ok",
    clientTotalMs: expect.any(Number),
    serverTotalMs: 20,
    databaseRoundtripMs: 10,
  });
});

it.each([
  [new Response(null, { status: 503 }), "http_5xx"],
  [Response.json({ envelope: "" }), "response_error"],
  [new Response("bad json", { status: 200 }), "response_error"],
] as const)("records a failed round request", async (response, outcome) => {
  const telemetry = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", telemetry);
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(response);
  await expect(createStartShotHttp(fetcher).issueStartShot(id, payload)).rejects.toThrow();
  expect(JSON.parse(telemetry.mock.calls[0][1].body)).toMatchObject({
    operation: "round_start",
    outcome,
  });
});

it("does not record unrelated shot-session requests", async () => {
  const telemetry = vi.fn();
  vi.stubGlobal("fetch", telemetry);
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({}));
  await createStartShotHttp(fetcher).selectSession(id, null);
  expect(telemetry).not.toHaveBeenCalled();
});
