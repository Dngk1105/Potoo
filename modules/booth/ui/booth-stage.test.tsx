import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { createDraft } from "@/modules/strip";

const mocks = vi.hoisted(() => ({
  capturedPeople: [] as unknown[],
  room: null as unknown,
  soundBlocked: false,
}));

vi.mock("@/modules/group-slot", () => ({
  GroupStage: ({ people }: { people: unknown[] }) => {
    mocks.capturedPeople = people;
    return React.createElement("div", { "data-slot": "group-stage-mock" });
  },
}));
vi.mock("@/modules/effects", () => ({
  findFace: vi.fn(),
  LiveLook: ({ children }: { children: React.ReactNode }) => children,
  lookForStage: () => ({ filter: null, accessories: [], anchor: null, alone: false }),
}));
vi.mock("@/modules/theme", () => ({
  isSoundBlocked: () => mocks.soundBlocked,
  subscribeSoundBlocked: () => () => {},
  unlockSound: vi.fn(async () => true),
  useOverlayUrl: () => () => null,
  useTheme: () => ({ theme: null }),
}));
vi.mock("@/modules/room", () => ({
  CameraPermissionDialog: () => null,
  DeviceButtons: () => null,
  LeaveRoomButton: () => null,
  ParticipantTile: () => null,
  RoomBar: () => null,
  personFill: () => ({ box: "", ink: "" }),
  useRoom: () => mocks.room,
}));

import { BoothStage } from "./booth-stage";

describe("BoothStage worker track (G16)", () => {
  test("passes connection.processedVideo(userId) to GroupStage", () => {
    const rawVideo = { tag: "raw" } as unknown as HTMLVideoElement;
    const workerVideo = { tag: "worker" } as unknown as HTMLVideoElement;
    const frame = {
      version: 1 as const,
      width: 600,
      height: 900,
      overlay: "",
      slots: [{ x: 0, y: 0, width: 600, height: 900, radius: 0 }],
    };
    const doc = createDraft(frame, ["u1"], "shared");
    mocks.room = {
      info: { id: "r1", members: [{ userId: "u1", name: "An" }] },
      devices: { camera: "on", mic: "on" },
      deviceError: null,
      toggleDevice: vi.fn(),
      connection: {
        video: () => rawVideo,
        processedVideo: () => workerVideo,
        startDevice: vi.fn(),
        dismissDeviceError: vi.fn(),
      },
      presence: { u1: { place: "booth", readyVersion: 1 } },
      userId: "u1",
      camera: { facing: "user", cameras: 1 },
    };

    renderToStaticMarkup(
      <BoothStage
        snapshot={{
          stage: { kind: "countdown", round: 1, seconds: 3 },
          session: {
            id: "s1",
            status: "running",
            rounds: 1,
            memberIds: ["u1"],
            doc,
            shots: [],
            paths: [],
            stripId: null,
          },
          shotUrls: {},
          maskUrls: {},
          cameraMissed: false,
          retrying: false,
        }}
        onRetry={async () => true}
        onCancel={async () => true}
      />,
    );
    expect(mocks.capturedPeople).toMatchObject([
      { userId: "u1", video: rawVideo, processed: workerVideo },
    ]);
  });

  test("shows Bật tiếng button only when browser blocks audio (G25)", () => {
    const frame = {
      version: 1 as const,
      width: 600,
      height: 900,
      overlay: "",
      slots: [{ x: 0, y: 0, width: 600, height: 900, radius: 0 }],
    };
    const doc = createDraft(frame, ["u1"], "shared");
    mocks.room = {
      info: { id: "r1", members: [{ userId: "u1", name: "An" }] },
      devices: { camera: "on", mic: "on" },
      deviceError: null,
      toggleDevice: vi.fn(),
      connection: {
        video: () => null,
        processedVideo: () => null,
        startDevice: vi.fn(),
        dismissDeviceError: vi.fn(),
      },
      presence: { u1: { place: "booth", readyVersion: 1 } },
      userId: "u1",
      camera: { facing: "user", cameras: 1 },
    };
    const snapshot = {
      stage: { kind: "countdown" as const, round: 1, seconds: 3 },
      session: {
        id: "s1",
        status: "running" as const,
        rounds: 1,
        memberIds: ["u1"],
        doc,
        shots: [],
        paths: [],
        stripId: null,
      },
      shotUrls: {},
      maskUrls: {},
      cameraMissed: false,
      retrying: false,
    };

    mocks.soundBlocked = false;
    const htmlOff = renderToStaticMarkup(
      <BoothStage snapshot={snapshot} onRetry={async () => true} onCancel={async () => true} />,
    );
    expect(htmlOff).not.toContain("Bật tiếng");

    mocks.soundBlocked = true;
    const htmlOn = renderToStaticMarkup(
      <BoothStage snapshot={snapshot} onRetry={async () => true} onCancel={async () => true} />,
    );
    expect(htmlOn).toContain("Bật tiếng");
    mocks.soundBlocked = false;
  });
});
