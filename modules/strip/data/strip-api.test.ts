import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchOwnStrips, fetchRoomStrips, fetchStrip, saveStrip, saveStripDoc } from "./strip-api";
import type { StripDoc } from "../logic/types";

const answer = (status: number, body: unknown = {}) => {
  const fetcher = vi.fn<typeof fetch>(async () => Response.json(body, { status }));
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
};
afterEach(() => vi.unstubAllGlobals());

describe("lists of strips", () => {
  it("asks for the strips of one room", async () => {
    const fetcher = answer(200, { strips: [{ id: "a" }] });
    expect(await fetchRoomStrips("room")).toEqual([{ id: "a" }]);
    expect(fetcher.mock.calls[0]![0]).toBe("/api/strips?roomId=room");
  });
  it("throws when the server fails", async () => {
    answer(503);
    await expect(fetchOwnStrips({ limit: 24 })).rejects.toThrow("503");
  });
});

describe("fetchStrip", () => {
  it("asks for one strip at full size", async () => {
    const strip = { id: "a", doc: { slots: [] } };
    const fetcher = answer(200, { strips: [strip] });
    expect(await fetchStrip("a", { roomId: "room" })).toEqual(strip);
    expect(fetcher.mock.calls[0]![0]).toBe("/api/strips?stripId=a&size=full&roomId=room");
  });
  it("is null for no strip, one without content, or a bad id", async () => {
    answer(200, { strips: [] });
    expect(await fetchStrip("a")).toBeNull();
    answer(200, { strips: [{ id: "a", mine: false }] });
    expect(await fetchStrip("a")).toBeNull();
    answer(400);
    expect(await fetchStrip("a")).toBeNull();
  });
  it("throws on any other failure", async () => {
    answer(503);
    await expect(fetchStrip("a")).rejects.toThrow("503");
  });
});

describe("saveStrip", () => {
  it("gives the id of the copy, or the same id when it already is one", async () => {
    answer(200, { stripId: "copy" });
    expect(await saveStrip("a")).toBe("copy");
    answer(409);
    expect(await saveStrip("a")).toBe("a");
  });
  it("throws when the server fails", async () => {
    answer(503);
    await expect(saveStrip("a")).rejects.toThrow("503");
  });
});

it("saveStripDoc tells whether it was saved", async () => {
  answer(200);
  expect(await saveStripDoc("a", {} as StripDoc)).toBe(true);
  answer(403);
  expect(await saveStripDoc("a", {} as StripDoc)).toBe(false);
});
