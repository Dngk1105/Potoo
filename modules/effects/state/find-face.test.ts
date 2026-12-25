import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const create = vi.hoisted(() => vi.fn());
vi.mock("@/core/vision", async (original) => ({
  ...(await original<typeof import("@/core/vision")>()),
  createFaceDetector: create,
}));

class FakeVideo {
  videoWidth = 100;
  videoHeight = 100;
}

beforeEach(() => {
  vi.resetModules();
  create.mockReset();
  vi.stubGlobal("HTMLVideoElement", FakeVideo);
});
afterEach(() => vi.unstubAllGlobals());

describe("face detector measurements", () => {
  it("does not measure when the model fails or video is not ready", async () => {
    const measure = vi.fn();
    create.mockRejectedValueOnce(new Error("unavailable"));
    const first = await import("./find-face");
    expect(
      await first.findFace(new FakeVideo() as unknown as HTMLVideoElement, measure),
    ).toBeNull();
    expect(measure).not.toHaveBeenCalled();
    vi.resetModules();
    const detect = vi.fn();
    create.mockResolvedValueOnce({ detect });
    const second = await import("./find-face");
    const video = new FakeVideo();
    video.videoWidth = 0;
    expect(await second.findFace(video as unknown as HTMLVideoElement, measure)).toBeNull();
    expect(detect).not.toHaveBeenCalled();
    expect(measure).not.toHaveBeenCalled();
  });

  it("measures only actual detection and ignores measurement errors", async () => {
    create.mockResolvedValue({
      detect: vi.fn().mockReturnValue({
        detections: [
          { boundingBox: { originX: 0, originY: 0, width: 50, height: 50 }, keypoints: [] },
        ],
      }),
    });
    const { findFace } = await import("./find-face");
    const measure = vi.fn(() => {
      throw new Error("measurement failed");
    });
    const result = await findFace(new FakeVideo() as unknown as HTMLVideoElement, measure);
    expect(result).toMatchObject({ width: 0.5, height: 0.5 });
    expect(measure).toHaveBeenCalledWith(expect.any(Number), expect.any(Number));
  });
});

describe("one video looked at from two places", () => {
  it("shares a fresh result and looks again later", async () => {
    const detect = vi.fn().mockReturnValue({ detections: [] });
    create.mockResolvedValue({ detect });
    const { findFace } = await import("./find-face");
    const clock = vi.spyOn(performance, "now").mockReturnValue(1000);
    const video = new FakeVideo() as unknown as HTMLVideoElement;
    await Promise.all([findFace(video), findFace(video)]);
    expect(detect).toHaveBeenCalledTimes(1);
    clock.mockReturnValue(1200);
    await findFace(video);
    expect(detect).toHaveBeenCalledTimes(2);
    clock.mockRestore();
  });
});
