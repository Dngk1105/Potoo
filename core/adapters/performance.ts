export type PerformanceMetric =
  | "web_lcp"
  | "web_inp"
  | "web_cls"
  | "shot_upload_ms"
  | "shot_upload_bytes"
  | "shot_upload_result"
  | "round_wait_ms"
  | "strip_ready_ms"
  | "room_connect_ms"
  | "room_connect_result"
  | "room_disconnect"
  | "room_reconnect_ms"
  | "room_signal_interrupt"
  | "room_signal_reconnect_ms"
  | "face_detect_ms"
  | "video_fps"
  | "network_bitrate_bps"
  | "network_packet_loss"
  | "network_jitter_ms"
  | "network_rtt_ms"
  | "camera_open_ms"
  | "camera_open_result";

/** A failed measurement must never interrupt the activity it observes. */
export function reportPerformance(name: PerformanceMetric, value: number): void {
  if (!Number.isFinite(value) || value < 0 || value > 1_000_000_000_000) return;
  try {
    void fetch("/api/performance", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, value }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Measurement failures do not affect the user's action.
  }
}
