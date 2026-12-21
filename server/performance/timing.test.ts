import { afterEach, expect, it, vi } from "vitest";
import { createServerTiming } from "./timing";

afterEach(() => vi.restoreAllMocks());

it("adds only total and database durations for the same response", async () => {
  vi.spyOn(performance, "now")
    .mockReturnValueOnce(10)
    .mockReturnValueOnce(15)
    .mockReturnValueOnce(35)
    .mockReturnValueOnce(50);
  const timing = createServerTiming();
  expect(await timing.database(async () => "result")).toBe("result");
  const response = timing.finish(new Response(null, { status: 204 }));
  expect(response.headers.get("server-timing")).toBe("server;dur=40.00, db;dur=20.00");
});

it("reports storage and database phases from the same response", async () => {
  vi.spyOn(performance, "now")
    .mockReturnValueOnce(0)
    .mockReturnValueOnce(1)
    .mockReturnValueOnce(5)
    .mockReturnValueOnce(10)
    .mockReturnValueOnce(16)
    .mockReturnValueOnce(20);
  const timing = createServerTiming();
  await timing.database(async () => undefined);
  await timing.storage(async () => undefined);
  expect(timing.finish(new Response()).headers.get("server-timing")).toBe(
    "server;dur=20.00, db;dur=4.00, storage;dur=6.00",
  );
});

it("does not hide database errors", async () => {
  const timing = createServerTiming();
  await expect(
    timing.database(async () => {
      throw new Error("failure");
    }),
  ).rejects.toThrow("failure");
});

it("does not emit invalid clock measurements", () => {
  vi.spyOn(performance, "now").mockReturnValueOnce(10).mockReturnValueOnce(5);
  const response = createServerTiming().finish(new Response());
  expect(response.headers.has("server-timing")).toBe(false);
});
