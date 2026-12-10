import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RemoteMediaTrack } from "@/core/contracts";
import { createMediaElements } from "./media-elements";

const track = (participantIdentity: string, trackId: string): RemoteMediaTrack => ({
  participantIdentity,
  trackId,
  track: {} as MediaStreamTrack,
  attach: vi.fn(),
  detach: vi.fn(),
});

// No DOM in this test environment: elements are plain objects that remember being removed.
const body = new Set<object>();
const fakeElement = () => {
  const element: Record<string, unknown> = {
    style: {},
    setAttribute: vi.fn(),
    play: () => Promise.resolve(),
    remove: () => body.delete(element),
  };
  return element;
};
beforeEach(() => {
  body.clear();
  vi.stubGlobal("document", {
    createElement: fakeElement,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    body: { appendChild: (element: object) => body.add(element) },
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("worker pictures", () => {
  it("keeps the processed picture apart from the camera and drops it when the worker goes", () => {
    const elements = createMediaElements();
    const camera = track("an", "cam");
    const processed = track("an", "processed");
    elements.sync([camera], [], [processed]);
    const cameraElement = elements.get("an");
    const processedElement = elements.getProcessed?.("an");
    expect(cameraElement).toBeDefined();
    expect(processedElement).toBeDefined();
    expect(processedElement).not.toBe(cameraElement);
    expect(processed.attach).toHaveBeenCalledWith(processedElement);
    const css =
      (processedElement as unknown as { style: { cssText?: string } }).style.cssText ?? "";
    expect(css).toContain("left:0");
    expect(css).not.toContain("-9999px");
    expect(css).toContain("opacity:0.01");

    elements.sync([camera], [], []);
    expect(elements.getProcessed?.("an")).toBeUndefined();
    expect(elements.get("an")).toBe(cameraElement);
    expect(body.has(processedElement as object)).toBe(false);
  });
});
