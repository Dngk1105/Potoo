import type { Room } from "livekit-client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { measureInboundVideo, startVideoStats } from "./network-stats";

const report = vi.hoisted(() => vi.fn());
vi.mock("../performance", () => ({ reportPerformance: report }));

const base = {
  id: "private-track-stat",
  type: "inbound-rtp",
  kind: "video",
  timestamp: 1_000,
  bytesReceived: 100,
  packetsReceived: 100,
  packetsLost: 5,
  jitter: 0.01,
  framesPerSecond: 24,
};

beforeEach(() => report.mockReset());
afterEach(() => vi.useRealTimers());

describe("received video measurements", () => {
  it("uses interval deltas for bitrate and packet loss", () => {
    const first = measureInboundVideo(base, null);
    expect(first?.measurements).toEqual([
      { name: "network_jitter_ms", value: 10 },
      { name: "video_fps", value: 24 },
    ]);
    const second = measureInboundVideo(
      {
        ...base,
        timestamp: 31_000,
        bytesReceived: 3_100,
        packetsReceived: 190,
        packetsLost: 15,
      },
      first!.counters,
    );
    expect(second?.measurements).toContainEqual({ name: "network_bitrate_bps", value: 800 });
    expect(second?.measurements).toContainEqual({ name: "network_packet_loss", value: 0.1 });
  });

  it("skips unrelated streams and invalid or reset counters", () => {
    expect(measureInboundVideo({ ...base, kind: "audio" }, null)).toBeNull();
    expect(measureInboundVideo({ ...base, type: "outbound-rtp" }, null)).toBeNull();
    const first = measureInboundVideo(base, null)!;
    const reset = measureInboundVideo(
      { ...base, timestamp: 2_000, bytesReceived: 1, packetsLost: 0 },
      first.counters,
    );
    expect(reset?.measurements.map(({ name }) => name)).toEqual(["network_jitter_ms", "video_fps"]);
    expect(
      measureInboundVideo({ ...base, jitter: -1, framesPerSecond: Number.NaN }, null)?.measurements,
    ).toEqual([]);
  });

  it("accepts negative lost counters but rejects a decreasing loss counter", () => {
    const first = measureInboundVideo({ ...base, packetsLost: -4 }, null)!;
    const second = measureInboundVideo(
      { ...base, timestamp: 2_000, packetsReceived: 108, packetsLost: -2 },
      first.counters,
    );
    expect(second?.measurements).toContainEqual({ name: "network_packet_loss", value: 0.2 });
    const decreasing = measureInboundVideo(
      { ...base, timestamp: 2_000, packetsLost: -5 },
      first.counters,
    );
    expect(decreasing?.measurements.map(({ name }) => name)).not.toContain("network_packet_loss");
  });

  it("measures bitrate without packet counters and loss without byte counters", () => {
    const bytesOnly = { ...base, packetsReceived: undefined, packetsLost: undefined };
    const firstBytes = measureInboundVideo(bytesOnly, null)!;
    const secondBytes = measureInboundVideo(
      { ...bytesOnly, timestamp: 31_000, bytesReceived: 3_100 },
      firstBytes.counters,
    );
    expect(secondBytes?.measurements).toContainEqual({ name: "network_bitrate_bps", value: 800 });
    const packetsOnly = { ...base, bytesReceived: undefined };
    const firstPackets = measureInboundVideo(packetsOnly, null)!;
    const secondPackets = measureInboundVideo(
      { ...packetsOnly, timestamp: 31_000, packetsReceived: 190, packetsLost: 15 },
      firstPackets.counters,
    );
    expect(secondPackets?.measurements).toContainEqual({ name: "network_packet_loss", value: 0.1 });
  });

  it("samples sender RTT when reported without sending its stat ID", async () => {
    vi.useFakeTimers();
    const sender = {
      getRTCStatsReport: vi
        .fn()
        .mockResolvedValue(
          new Map([
            [
              "private-rtt",
              { id: "private-rtt", type: "remote-inbound-rtp", roundTripTime: 0.042 },
            ],
          ]),
        ),
    };
    const connection = {
      localParticipant: {
        videoTrackPublications: new Map([["private-sender", { track: sender }]]),
      },
      remoteParticipants: new Map(),
    } as unknown as Room;
    const { stop } = startVideoStats(connection, () => true);
    await vi.advanceTimersByTimeAsync(0);
    expect(report).toHaveBeenCalledWith("network_rtt_ms", 42);
    expect(JSON.stringify(report.mock.calls)).not.toContain("private-");
    stop();
  });

  it("stops sampling and does not send track identifiers", async () => {
    vi.useFakeTimers();
    const getRTCStatsReport = vi.fn().mockResolvedValue(new Map([[base.id, base]]));
    const track = { getRTCStatsReport };
    const connection = {
      localParticipant: { videoTrackPublications: new Map() },
      remoteParticipants: new Map([
        ["private-user", { videoTrackPublications: new Map([["private-publication", { track }]]) }],
      ]),
    } as unknown as Room;
    const { stop } = startVideoStats(connection, () => true);
    await vi.advanceTimersByTimeAsync(0);
    expect(report).toHaveBeenCalledWith("network_jitter_ms", 10);
    expect(report).toHaveBeenCalledWith("video_fps", 24);
    expect(JSON.stringify(report.mock.calls)).not.toContain("private-");
    stop();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(getRTCStatsReport).toHaveBeenCalledTimes(1);
  });

  it("reports interval rates within the first 15 seconds when a track is present", async () => {
    vi.useFakeTimers();
    const next = {
      ...base,
      timestamp: 16_000,
      bytesReceived: 1_600,
      packetsReceived: 190,
      packetsLost: 15,
    };
    const getRTCStatsReport = vi
      .fn()
      .mockResolvedValueOnce(new Map([[base.id, base]]))
      .mockResolvedValueOnce(new Map([[base.id, next]]));
    const connection = {
      localParticipant: { videoTrackPublications: new Map() },
      remoteParticipants: new Map([
        ["user", { videoTrackPublications: new Map([["p", { track: { getRTCStatsReport } }]]) }],
      ]),
    } as unknown as Room;
    const { stop } = startVideoStats(connection, () => true);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(report).toHaveBeenCalledWith("network_bitrate_bps", 800);
    expect(report).toHaveBeenCalledWith("network_packet_loss", 0.1);
    stop();
  });

  it("primes a track that arrives between intervals", async () => {
    vi.useFakeTimers();
    const next = {
      ...base,
      timestamp: 13_000,
      bytesReceived: 1_300,
      packetsReceived: 190,
      packetsLost: 15,
    };
    const getRTCStatsReport = vi
      .fn()
      .mockResolvedValueOnce(new Map([[base.id, base]]))
      .mockResolvedValueOnce(new Map([[base.id, next]]));
    const track = { getRTCStatsReport };
    const publications = new Map<string, { track: typeof track }>();
    const connection = {
      localParticipant: { videoTrackPublications: new Map() },
      remoteParticipants: new Map([["user", { videoTrackPublications: publications }]]),
    } as unknown as Room;
    const stats = startVideoStats(connection, () => true);
    await vi.advanceTimersByTimeAsync(3_000);
    publications.set("p", { track });
    stats.prime(track);
    await vi.advanceTimersByTimeAsync(0);
    expect(report).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(12_000);
    expect(report).toHaveBeenCalledWith("network_bitrate_bps", 800);
    expect(report).toHaveBeenCalledWith("network_packet_loss", 0.1);
    stats.stop();
  });

  it("samples after a slow prime overlaps the periodic tick", async () => {
    vi.useFakeTimers();
    let finish!: (value: Map<string, typeof base>) => void;
    const next = {
      ...base,
      timestamp: 3_000,
      bytesReceived: 300,
      packetsReceived: 190,
      packetsLost: 15,
    };
    const getRTCStatsReport = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finish = resolve;
          }),
      )
      .mockResolvedValueOnce(new Map([[base.id, next]]));
    const track = { getRTCStatsReport };
    const publications = new Map<string, { track: typeof track }>();
    const connection = {
      localParticipant: { videoTrackPublications: new Map() },
      remoteParticipants: new Map([["user", { videoTrackPublications: publications }]]),
    } as unknown as Room;
    const stats = startVideoStats(connection, () => true);
    await vi.advanceTimersByTimeAsync(14_000);
    publications.set("p", { track });
    stats.prime(track);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(report).not.toHaveBeenCalled();
    finish(new Map([[base.id, base]]));
    await vi.advanceTimersByTimeAsync(0);
    expect(report).toHaveBeenCalledWith("network_bitrate_bps", 800);
    expect(report).toHaveBeenCalledWith("network_packet_loss", 0.1);
    stats.stop();
  });

  it("recovers after a stats call never resolves", async () => {
    vi.useFakeTimers();
    const getRTCStatsReport = vi
      .fn()
      .mockImplementationOnce(() => new Promise(() => {}))
      .mockResolvedValueOnce(new Map([[base.id, base]]));
    const connection = {
      localParticipant: { videoTrackPublications: new Map() },
      remoteParticipants: new Map([
        ["user", { videoTrackPublications: new Map([["p", { track: { getRTCStatsReport } }]]) }],
      ]),
    } as unknown as Room;
    const { stop } = startVideoStats(connection, () => true);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(getRTCStatsReport).toHaveBeenCalledTimes(2);
    expect(report).toHaveBeenCalledWith("video_fps", 24);
    stop();
  });

  it("does not report a pending sample after the connection stops", async () => {
    vi.useFakeTimers();
    let finish!: (value: Map<string, typeof base>) => void;
    const track = {
      getRTCStatsReport: () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    };
    const connection = {
      localParticipant: { videoTrackPublications: new Map() },
      remoteParticipants: new Map([
        ["user", { videoTrackPublications: new Map([["p", { track }]]) }],
      ]),
    } as unknown as Room;
    const { stop } = startVideoStats(connection, () => true);
    await vi.advanceTimersByTimeAsync(0);
    stop();
    finish(new Map([[base.id, base]]));
    await Promise.resolve();
    expect(report).not.toHaveBeenCalled();
  });
});
