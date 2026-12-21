import type { NextRequest } from "next/server";
import { z } from "zod";
import { error, jsonObject, withRouteAuth } from "@/server/http";
import { performanceEnvironment } from "@/server/performance";

const measurement = z.strictObject({
  name: z.enum([
    "session_started",
    "session_done",
    "session_cancelled",
    "room_connect_ms",
    "room_connect_result",
    "room_reconnect_ms",
    "room_disconnect",
    "shot_upload_ms",
    "shot_upload_bytes",
    "shot_upload_result",
    "round_retry",
    "round_started",
    "round_wait_ms",
    "strip_ready_ms",
    "camera_open_ms",
    "camera_open_result",
    "effect_frame_ms",
    "face_detect_ms",
    "room_signal_interrupt",
    "room_signal_reconnect_ms",
    "video_fps",
    "network_rtt_ms",
    "network_jitter_ms",
    "network_packet_loss",
    "network_bitrate_bps",
    "web_lcp",
    "web_inp",
    "web_cls",
  ]),
  value: z.number().finite().min(0).max(1_000_000_000_000),
});

export async function POST(request: NextRequest) {
  return withRouteAuth(request, async ({ user, createAdminClient }) => {
    const parsed = measurement.safeParse(await jsonObject(request, 512));
    if (!parsed.success) return error(400, "INVALID_REQUEST", "Invalid request");
    const result = await createAdminClient().rpc("record_performance_metric", {
      p_actor: user.id,
      p_name: parsed.data.name,
      p_value: parsed.data.value,
      p_environment: performanceEnvironment(),
    });
    if (result.error?.code === "P0001") return error(429, "RATE_LIMITED", "Too many measurements");
    if (result.error) return error(503, "SERVICE_UNAVAILABLE", "Service unavailable");
    return new Response(null, { status: 204 });
  });
}
