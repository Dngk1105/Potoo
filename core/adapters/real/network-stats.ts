import type { Room } from "livekit-client";
import { reportPerformance, type PerformanceMetric } from "../performance";

const SAMPLE_MS = 15_000;
const STATS_TIMEOUT_MS = 5_000;
type Measurement = { name: PerformanceMetric; value: number };
type Counters = {
  timestamp: number;
  bytes: number | null;
  received: number | null;
  lost: number | null;
};
type VideoReport = { measurements: Measurement[]; counters: Counters | null };

function numberOf(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

/** Only received video is measured. Missing or reset counters do not produce derived rates. */
export function measureInboundVideo(value: unknown, previous: Counters | null): VideoReport | null {
  if (!value || typeof value !== "object") return null;
  const stat = value as Record<string, unknown>;
  if (stat.type !== "inbound-rtp" || (stat.kind ?? stat.mediaType) !== "video") return null;
  const measurements: Measurement[] = [];
  const jitter = numberOf(stat.jitter);
  const fps = numberOf(stat.framesPerSecond);
  if (jitter !== null) measurements.push({ name: "network_jitter_ms", value: jitter * 1000 });
  if (fps !== null) measurements.push({ name: "video_fps", value: fps });
  const timestamp = numberOf(stat.timestamp);
  const bytes = numberOf(stat.bytesReceived);
  const received = numberOf(stat.packetsReceived);
  const lost =
    typeof stat.packetsLost === "number" && Number.isFinite(stat.packetsLost)
      ? stat.packetsLost
      : null;
  if (timestamp === null) return { measurements, counters: null };
  const counters = { timestamp, bytes, received, lost };
  if (!previous || timestamp <= previous.timestamp) return { measurements, counters };
  if (bytes !== null && previous.bytes !== null && bytes >= previous.bytes) {
    measurements.push({
      name: "network_bitrate_bps",
      value: ((bytes - previous.bytes) * 8 * 1000) / (timestamp - previous.timestamp),
    });
  }
  if (received !== null && lost !== null && previous.received !== null && previous.lost !== null) {
    const receivedDelta = received - previous.received;
    const lostDelta = lost - previous.lost;
    if (receivedDelta >= 0 && lostDelta >= 0 && receivedDelta + lostDelta > 0) {
      measurements.push({
        name: "network_packet_loss",
        value: lostDelta / (receivedDelta + lostDelta),
      });
    }
  }
  return { measurements, counters };
}

function reportEntries(report: RTCStatsReport, states: Map<string, Counters>, emit: boolean) {
  report.forEach((entry) => {
    const result = measureInboundVideo(entry, states.get(entry.id) ?? null);
    if (!result) return;
    if (result.counters) states.set(entry.id, result.counters);
    else states.delete(entry.id);
    if (emit)
      for (const metric of result.measurements) reportPerformance(metric.name, metric.value);
  });
}

async function readStats(track: { getRTCStatsReport(): Promise<RTCStatsReport | undefined> }) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      track.getRTCStatsReport(),
      new Promise<undefined>((resolve) => {
        timer = setTimeout(() => resolve(undefined), STATS_TIMEOUT_MS);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

type StatsTrack = { getRTCStatsReport(): Promise<RTCStatsReport | undefined> };

async function sampleTrack(
  track: StatsTrack,
  isActive: () => boolean,
  previous: WeakMap<object, Map<string, Counters>>,
  inFlight: WeakMap<object, Promise<void>>,
  emit: boolean,
) {
  const ongoing = inFlight.get(track);
  if (ongoing) {
    await ongoing;
    if (!emit || !isActive()) return;
  }
  const reading = (async () => {
    try {
      const report = await readStats(track);
      if (!report || !isActive()) return;
      const states = previous.get(track) ?? new Map<string, Counters>();
      previous.set(track, states);
      reportEntries(report, states, emit);
    } catch {
      // A track can disappear while its stats are being read.
    }
  })();
  inFlight.set(track, reading);
  try {
    await reading;
  } finally {
    if (inFlight.get(track) === reading) inFlight.delete(track);
  }
}

async function sampleSender(
  track: { getRTCStatsReport(): Promise<RTCStatsReport | undefined> },
  isActive: () => boolean,
) {
  try {
    const report = await readStats(track);
    if (!report || !isActive()) return;
    let sent = false;
    report.forEach((entry) => {
      const stat = entry as unknown as Record<string, unknown>;
      if (sent || stat.type !== "remote-inbound-rtp") return;
      const seconds = numberOf(stat.roundTripTime);
      if (seconds === null) return;
      sent = true;
      reportPerformance("network_rtt_ms", seconds * 1000);
    });
  } catch {
    // Sender stats can be unavailable while a track is stopping.
  }
}

/** Track references and stats IDs remain in memory and never enter the reported measurements. */
export function startVideoStats(connection: Room, isActive: () => boolean) {
  const previous = new WeakMap<object, Map<string, Counters>>();
  const inFlight = new WeakMap<object, Promise<void>>();
  let stopped = false;
  let pending = false;
  const sample = async () => {
    if (stopped || pending || !isActive()) return;
    pending = true;
    try {
      for (const publication of connection.localParticipant.videoTrackPublications.values()) {
        if (publication.track) await sampleSender(publication.track, () => !stopped && isActive());
        if (stopped || !isActive()) return;
      }
      for (const participant of connection.remoteParticipants.values()) {
        for (const publication of participant.videoTrackPublications.values()) {
          const track = publication.track;
          if (!track) continue;
          await sampleTrack(track, () => !stopped && isActive(), previous, inFlight, true);
          if (stopped || !isActive()) return;
        }
      }
    } finally {
      pending = false;
    }
  };
  void sample().catch(() => {});
  const timer = setInterval(() => void sample().catch(() => {}), SAMPLE_MS);
  return {
    prime(track: StatsTrack) {
      if (stopped || !isActive() || previous.has(track)) return;
      void sampleTrack(track, () => !stopped && isActive(), previous, inFlight, false);
    },
    stop() {
      stopped = true;
      clearInterval(timer);
    },
  };
}
