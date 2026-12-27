import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { RoomBus, RoomEvent, RoomPort } from "@/core/contracts";
import type { RoomInfo } from "../data/room-info";
import { isReady } from "../logic/presence";
import { DEFAULT_SETTINGS } from "../logic/settings";
import { createRoomConnection } from "./room-connection";

const report = vi.hoisted(() => vi.fn());
vi.mock("@/core/adapters", () => ({ reportPerformance: report }));

const info = (change: Partial<RoomInfo> = {}): RoomInfo => ({
  id: "room",
  name: "",
  pin: "123456",
  hostId: "me",
  status: "open",
  frameId: null,
  themeId: null,
  mode: "per-person",
  boothVersion: 1,
  stripDraft: null,
  settings: { ...DEFAULT_SETTINGS, approveJoins: false },
  requests: [],
  finishedSessions: 0,
  session: null,
  members: [{ userId: "me", name: "Me" }],
  ...change,
});

function fakeTrack() {
  return Object.assign(new EventTarget(), { stop: vi.fn() }) as unknown as MediaStreamTrack;
}

function setup() {
  let online: string[] = [];
  let serverInfo: RoomInfo | null = info();
  const onChange = new Set<() => void>();
  const onBus = new Map<string, (payload: unknown, sender: { identity: string }) => void>();
  const sent: RoomEvent[] = [];
  const tracks: MediaStreamTrack[] = [];

  const room = {
    join: vi.fn(async () => {
      online = ["me"];
    }),
    leave: vi.fn(async () => {
      online = [];
    }),
    wasReplaced: vi.fn(() => false),
    participants: () => online.map((identity) => ({ identity, attributes: { role: "member" } })),
    onParticipantsChanged: (listener: () => void) => {
      onChange.add(listener);
      return () => onChange.delete(listener);
    },
    remoteTracks: () => [],
    remoteAudioTracks: () => [],
    onRemoteTracksChanged: () => () => {},
    publishTrack: vi.fn<(track: MediaStreamTrack) => Promise<void>>(async () => {}),
  };
  const bus = {
    send: vi.fn(async (event: RoomEvent) => {
      sent.push(event);
    }),
    on: (type: string, listener: never) => {
      onBus.set(type, listener);
      return () => onBus.delete(type);
    },
  };
  const elements = { get: vi.fn(), setLocal: vi.fn(), sync: vi.fn(), clear: vi.fn() };
  const getStream = vi.fn<(constraints?: MediaStreamConstraints) => Promise<MediaStream>>(
    async () => {
      const track = fakeTrack();
      tracks.push(track);
      return { getTracks: () => [track], getVideoTracks: () => [track] } as unknown as MediaStream;
    },
  );
  const fetchInfo = vi.fn(async () => serverInfo);
  const connection = createRoomConnection({
    userId: "me",
    initialInfo: info(),
    room: room as unknown as RoomPort,
    bus: bus as unknown as RoomBus,
    mediaSource: { getStream },
    elements,
    fetchInfo,
  });
  return {
    connection,
    room,
    sent,
    tracks,
    getStream,
    fetchInfo,
    elements,
    get: () => connection.getSnapshot(),
    people(...identities: string[]) {
      online = identities;
      for (const listener of onChange) listener();
    },
    server(next: RoomInfo | null) {
      serverInfo = next;
    },
    receive(type: string, payload?: unknown, identity = "bo") {
      onBus.get(type)?.(payload, { identity });
    },
    presences: () => sent.filter((event) => event.type === "PRESENCE"),
  };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

let t: ReturnType<typeof setup>;
let stop: () => void;
beforeEach(async () => {
  report.mockReset();
  t = setup();
  stop = t.connection.start();
  await settle();
});

describe("joining", () => {
  test("measures the connection attempt", () => {
    expect(report).toHaveBeenCalledWith("room_connect_result", 1);
    expect(report).toHaveBeenCalledWith("room_connect_ms", expect.any(Number));
  });

  test("connects and asks everyone where they are", () => {
    expect(t.get().status).toBe("connected");
    expect(t.presences().at(-1)?.payload).toEqual({
      place: "lobby",
      readyVersion: null,
      ask: true,
    });
  });

  test("answers newcomers and those who ask", () => {
    t.sent.length = 0;
    t.people("me", "bo");
    expect(t.presences()).toHaveLength(1);
    t.receive("PRESENCE", { place: "gallery", readyVersion: null, ask: true });
    expect(t.presences()).toHaveLength(2);
    expect(t.presences().every((event) => event.payload?.ask === false)).toBe(true);
    expect(t.get().presence.bo).toEqual({ place: "gallery", readyVersion: null });
  });

  test("forgets people who left", () => {
    t.people("me", "bo");
    t.receive("PRESENCE", { place: "lobby", readyVersion: 1, ask: false });
    t.people("me");
    expect(t.get().presence.bo).toBeUndefined();
  });

  test("survives being stopped and started again, as StrictMode does", async () => {
    stop();
    stop = t.connection.start();
    await settle();
    expect(t.get().status).toBe("connected");
    expect(t.room.join).toHaveBeenCalledTimes(2);
  });

  test("an answer that arrives after stopping changes nothing", async () => {
    const fresh = setup();
    fresh.connection.start()();
    await settle();
    expect(fresh.get().status).toBe("connecting");
    expect(fresh.sent).toEqual([]);
  });
});

describe("losing the call", () => {
  beforeEach(async () => {
    stop();
    vi.useFakeTimers();
    stop = t.connection.start();
    await vi.advanceTimersByTimeAsync(0);
  });
  afterEach(() => {
    stop();
    vi.useRealTimers();
  });

  test("tries again by itself", async () => {
    t.people();
    expect(t.get().status).toBe("lost");
    await vi.advanceTimersByTimeAsync(5000);
    expect(t.get().status).toBe("connected");
  });

  test("but not when another device took over", async () => {
    await t.connection.startDevice("camera");
    t.room.wasReplaced.mockReturnValue(true);
    t.people();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(t.get()).toMatchObject({ status: "replaced", devices: { camera: "off" } });
  });

  test("nor when taken out of the room", async () => {
    t.server(null);
    t.people();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(t.get().status).toBe("gone");
  });

  test("keeps reading the room while somebody is away, until the server takes them out", async () => {
    t.server(info({ members: [...info().members, { userId: "bo", name: "Bo" }] }));
    t.receive("ROOM_CHANGED");
    await vi.advanceTimersByTimeAsync(0);
    t.server(info());
    await vi.advanceTimersByTimeAsync(5000);
    expect(t.get().info.members).toHaveLength(1);
    t.fetchInfo.mockClear();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(t.fetchInfo).not.toHaveBeenCalled();
  });
});

describe("arrivals", () => {
  const withBo = info({
    members: [
      { userId: "me", name: "Me" },
      { userId: "bo", name: "Bo" },
    ],
  });

  test("a newcomer is announced by name, once", async () => {
    const told = vi.fn();
    t.connection.onArrival(told);
    t.server(withBo);
    t.people("me", "bo");
    t.people("me", "bo");
    await settle();
    expect(told.mock.calls).toEqual([[["Bo"]]]);
  });

  test("those already there are not announced to someone who just came", async () => {
    const fresh = setup();
    const told = vi.fn();
    fresh.connection.onArrival(told);
    fresh.server(withBo);
    fresh.room.join.mockImplementation(async () => fresh.people("me", "bo"));
    fresh.connection.start();
    await settle();
    expect(told).not.toHaveBeenCalled();
  });
});

describe("people waiting for the host", () => {
  test.each([
    ["the host of an approval room looks again and again", "me", true, 3],
    ["a member does not", "bo", true, 0],
    ["nor the host of an open room", "me", false, 0],
  ])("%s", async (_name, hostId, approveJoins, reads) => {
    t.server(info({ hostId, settings: { ...DEFAULT_SETTINGS, approveJoins } }));
    t.receive("ROOM_CHANGED");
    await settle();
    stop();
    vi.useFakeTimers();
    try {
      stop = t.connection.start();
      await vi.advanceTimersByTimeAsync(0);
      t.fetchInfo.mockClear();
      await vi.advanceTimersByTimeAsync(12_500);
      expect(t.fetchInfo).toHaveBeenCalledTimes(reads);
      stop();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("READY", () => {
  const ready = () => isReady(t.get().presence.me, t.get().info.boothVersion);

  test("is void once the host changes the booth", async () => {
    t.connection.setReady(true);
    expect(ready()).toBe(true);
    expect(t.presences().at(-1)?.payload).toMatchObject({ readyVersion: 1 });
    t.server(info({ boothVersion: 2 }));
    t.receive("ROOM_CHANGED");
    await settle();
    expect(ready()).toBe(false);
  });

  test("is lost by opening the gallery, and everyone is told", () => {
    t.connection.setReady(true);
    t.connection.goTo("gallery");
    expect(t.presences().at(-1)?.payload).toEqual({
      place: "gallery",
      readyVersion: null,
      ask: false,
    });
    t.connection.goTo("lobby");
    expect(ready()).toBe(false);
  });
  test("is lost when the camera turns off or is unplugged", async () => {
    await t.connection.startDevice("camera");
    t.connection.setReady(true);
    expect(ready()).toBe(true);
    t.connection.stopDevice("camera");
    expect(ready()).toBe(false);
    expect(t.presences().at(-1)?.payload).toMatchObject({ readyVersion: null });

    await t.connection.startDevice("camera");
    t.connection.setReady(true);
    expect(ready()).toBe(true);
    t.tracks.at(-1)?.dispatchEvent(new Event("ended"));
    expect(ready()).toBe(false);
    expect(t.presences().at(-1)?.payload).toMatchObject({ readyVersion: null });
  });
});

describe("room data", () => {
  test("changes during a read cause one more read, not many", async () => {
    t.fetchInfo.mockClear();
    t.receive("ROOM_CHANGED");
    t.receive("ROOM_CHANGED");
    t.receive("ROOM_CHANGED");
    await settle();
    expect(t.fetchInfo).toHaveBeenCalledTimes(2);
  });

  test("a failed read keeps what is on screen", async () => {
    t.fetchInfo.mockRejectedValueOnce(new Error("offline"));
    t.receive("ROOM_CHANGED");
    await settle();
    expect(t.get()).toMatchObject({ status: "connected", info: { id: "room" } });
  });

  test("ended room: devices off and call left", async () => {
    await t.connection.startDevice("camera");
    await t.connection.startDevice("mic");
    t.server(info({ status: "ended" }));
    t.people();
    await settle();
    expect(t.get()).toMatchObject({
      info: { status: "ended" },
      devices: { camera: "off", mic: "off" },
    });
    expect(t.tracks[0]?.stop).toHaveBeenCalled();
    expect(t.tracks[1]?.stop).toHaveBeenCalled();
    expect(t.room.leave).toHaveBeenCalled();
  });

  test("re-asks presence when the call reconnects with the same participants", () => {
    t.people("me", "bo");
    t.sent.length = 0;
    // LiveKit Reconnected fires onParticipantsChanged without changing the online set.
    t.people("me", "bo");
    expect(t.presences().at(-1)?.payload).toMatchObject({ ask: true });
  });

  test("no longer a member: devices off, call left", async () => {
    await t.connection.startDevice("camera");
    t.server(null);
    t.receive("ROOM_CHANGED");
    await settle();
    expect(t.get()).toMatchObject({ status: "gone", devices: { camera: "off" } });
    expect(t.tracks[0]?.stop).toHaveBeenCalled();
    expect(t.room.leave).toHaveBeenCalled();
  });

  test("a lost connection can be rejoined with the camera still on", async () => {
    await t.connection.startDevice("camera");
    t.people();
    expect(t.get()).toMatchObject({ status: "lost", devices: { camera: "on" } });
    t.room.publishTrack.mockClear();
    t.connection.rejoin();
    await settle();
    expect(t.get().status).toBe("connected");
    expect(t.room.publishTrack).toHaveBeenCalledWith(t.tracks[0]);
  });
});

describe("devices", () => {
  test("the camera is opened at shot size, published and shown", async () => {
    await t.connection.startDevice("camera");
    expect(t.getStream.mock.calls[0]).toMatchObject([
      { video: { width: { ideal: 1280 }, height: { ideal: 720 } } },
    ]);
    expect(t.room.publishTrack).toHaveBeenCalledWith(t.tracks[0]);
    expect(t.get().withVideo.has("me")).toBe(true);
    expect(t.connection.cameraTrack()).toBe(t.tracks[0]);
  });

  test("moving between pages leaves it alone", async () => {
    await t.connection.startDevice("camera");
    for (const place of ["gallery", "lobby", "studio", "lobby"] as const) t.connection.goTo(place);
    expect(t.tracks[0]?.stop).not.toHaveBeenCalled();
    expect(t.room.join).toHaveBeenCalledTimes(1);
    expect(t.elements.clear).not.toHaveBeenCalled();
  });

  test("an unplugged camera counts as off", async () => {
    await t.connection.startDevice("camera");
    t.tracks[0]?.dispatchEvent(new Event("ended"));
    expect(t.get().devices.camera).toBe("off");
    expect(t.get().withVideo.has("me")).toBe(false);
  });

  test("a refused camera says why", async () => {
    t.getStream.mockRejectedValueOnce(new DOMException("", "NotAllowedError"));
    await t.connection.startDevice("camera");
    expect(t.get()).toMatchObject({
      devices: { camera: "off" },
      deviceErrors: { camera: "denied" },
    });
  });

  test("a camera that opens after leaving is closed at once", async () => {
    const opening = t.connection.startDevice("camera");
    stop();
    await opening;
    expect(t.tracks[0]?.stop).toHaveBeenCalled();
    expect(t.get().devices.camera).toBe("off");
  });
});

describe("START_SHOT", () => {
  const shot = { sessionId: "s", requestId: "r", round: 1, attempt: 1, delayMs: 6000 };

  test("reaches a booth that opens just after it came, with the time that is left", () => {
    vi.useFakeTimers();
    try {
      t.receive("START_SHOT", shot);
      vi.advanceTimersByTime(4000);
      const listener = vi.fn();
      t.connection.onStartShot(listener);
      expect(listener).toHaveBeenCalledExactlyOnceWith({ ...shot, delayMs: 2000 });
    } finally {
      vi.useRealTimers();
    }
  });

  test("is forgotten when it is too late to take the photo", () => {
    vi.useFakeTimers();
    try {
      t.receive("START_SHOT", shot);
      vi.advanceTimersByTime(17_000);
      const listener = vi.fn();
      t.connection.onStartShot(listener);
      expect(listener).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});

test("says again where it is, for somebody who could not hear it the first time", async () => {
  vi.useFakeTimers();
  const t = setup();
  const stop = t.connection.start();
  try {
    await vi.advanceTimersByTimeAsync(0);
    t.people("me", "bo");
    t.connection.setReady(true);
    t.sent.length = 0;
    await vi.advanceTimersByTimeAsync(4500);
    expect(t.presences().at(-1)?.payload).toMatchObject({ readyVersion: 1 });
  } finally {
    stop();
    vi.useRealTimers();
  }
});

describe("FX", () => {
  test("sends at most two a second, without guaranteed delivery", async () => {
    await settle();
    t.sent.length = 0;
    for (let i = 0; i < 5; i++) t.connection.sendFx("winter-hat");
    const fx = t.sent.filter((event) => event.type === "FX");
    expect(fx).toEqual([
      { type: "FX", payload: { name: "winter-hat" } },
      { type: "FX", payload: { name: "winter-hat" } },
    ]);
  });

  test("hears other people's effects, not its own", () => {
    const listener = vi.fn();
    t.connection.onFx(listener);
    t.receive("FX", { name: "party-hat" }, "me");
    t.receive("FX", { name: "party-hat" }, "bo");
    expect(listener).toHaveBeenCalledExactlyOnceWith("party-hat", "bo");
  });

  test("shows at most two a second from one person, whatever they send", () => {
    const listener = vi.fn();
    t.connection.onFx(listener);
    for (let i = 0; i < 5; i++) t.receive("FX", { name: "party-hat" }, "bo");
    t.receive("FX", { name: "blush" }, "cu");
    expect(listener.mock.calls).toEqual([
      ["party-hat", "bo"],
      ["party-hat", "bo"],
      ["blush", "cu"],
    ]);
  });
});
