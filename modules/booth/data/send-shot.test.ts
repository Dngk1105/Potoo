import { afterEach, describe, expect, it, vi } from "vitest";
import type { StoragePort } from "@/core/contracts";
import { sendShot } from "./send-shot";

const report = vi.hoisted(() => vi.fn());
vi.mock("@/core/adapters", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/core/adapters")>()),
  reportPerformance: report,
}));

const shot = {
  sessionId: "session",
  userId: "user",
  round: 0,
  attempt: 1,
  image: new Blob(["abc"], { type: "image/jpeg" }),
  look: { filter: null, face: null, accessories: [] },
};

afterEach(() => {
  report.mockReset();
  vi.unstubAllGlobals();
});

describe("sendShot performance measurements", () => {
  it.each(["uploaded", "queued"] as const)(
    "records %s without changing the upload result",
    async (status) => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 200 })));
      const storage: StoragePort = {
        upload: vi
          .fn()
          .mockResolvedValue({ ok: true, data: { bucket: "media", path: "x", status } }),
        flushPending: vi.fn(),
        dispose: vi.fn(),
        getUrl: vi.fn(),
        remove: vi.fn(),
      };
      expect(await sendShot(storage, shot, new AbortController().signal)).toBe(true);
      expect(report).toHaveBeenCalledWith("shot_upload_bytes", 3);
      expect(report).toHaveBeenCalledWith("shot_upload_result", status === "uploaded" ? 1 : 2);
      if (status === "uploaded")
        expect(report).toHaveBeenCalledWith("shot_upload_ms", expect.any(Number));
      else expect(report).not.toHaveBeenCalledWith("shot_upload_ms", expect.anything());
    },
  );
});
