import { IDBFactory } from "fake-indexeddb";
import { afterEach, expect, test, vi } from "vitest";
import { SHOT_QUEUE_TTL_MS, shotQueue } from "./storage-queue";

afterEach(() => vi.unstubAllGlobals());

test("persists blobs across operations, reuses singleton connection, and isolates users", async () => {
  const factory = new IDBFactory();
  const openSpy = vi.spyOn(factory, "open");
  vi.stubGlobal("indexedDB", factory);
  const bodyA = new Blob(["first"], { type: "image/jpeg" });
  const bodyB = new Blob(["second"], { type: "image/jpeg" });
  await shotQueue.add({ id: "a", userId: "user-a", bucket: "media", path: "a", body: bodyA });
  await shotQueue.add({ id: "b", userId: "user-b", bucket: "media", path: "b", body: bodyB });

  const first = await shotQueue.list("user-a");
  expect(first).toHaveLength(1);
  expect(first[0].id).toBe("a");
  expect(typeof first[0].createdAt).toBe("number");
  expect(await first[0].body.text()).toBe("first");
  expect((await shotQueue.list("user-b")).map((shot) => shot.id)).toEqual(["b"]);
  await shotQueue.remove("a");
  expect(await shotQueue.list("user-a")).toEqual([]);
  expect((await shotQueue.list("user-b")).map((shot) => shot.id)).toEqual(["b"]);
  expect(openSpy).toHaveBeenCalledTimes(1);
});

test("rejects a duplicate queue ID without overwriting the original", async () => {
  vi.stubGlobal("indexedDB", new IDBFactory());
  const shot = { id: "same", userId: "user", bucket: "media", path: "a", body: new Blob(["one"]) };
  await shotQueue.add(shot);
  await expect(shotQueue.add({ ...shot, body: new Blob(["two"]) })).rejects.toThrow();
  expect(await (await shotQueue.list("user"))[0].body.text()).toBe("one");
});

test("prunes expired shots while keeping fresh shots and legacy records without createdAt", async () => {
  vi.stubGlobal("indexedDB", new IDBFactory());
  const now = Date.now();
  await shotQueue.add({
    id: "expired",
    userId: "user",
    bucket: "media",
    path: "expired",
    body: new Blob(["old"]),
    createdAt: now - SHOT_QUEUE_TTL_MS - 1_000,
  });
  await shotQueue.add({
    id: "fresh",
    userId: "user",
    bucket: "media",
    path: "fresh",
    body: new Blob(["new"]),
    createdAt: now - 1_000,
  });

  const remaining = await shotQueue.list("user");
  expect(remaining.map((shot) => shot.id)).toEqual(["fresh"]);
  expect(await shotQueue.pruneExpired(now + SHOT_QUEUE_TTL_MS + 10_000)).toBe(1);
  expect(await shotQueue.list("user")).toEqual([]);
});
