import type { NextRequest } from "next/server";
import { z } from "zod";
import { nullable } from "@/server/db";
import { error, jsonObject, withRouteAuth } from "@/server/http";
import { performanceEnvironment } from "@/server/performance";

const duration = z.number().finite().min(0).max(3_600_000);
const measurement = z.strictObject({
  operation: z.enum([
    "room_join",
    "session_start",
    "round_start",
    "shot_upload",
    "shot_record",
    "session_read",
    "strip_read",
  ]),
  outcome: z.enum([
    "ok",
    "http_4xx",
    "http_5xx",
    "http_other",
    "network_error",
    "cancelled",
    "response_error",
  ]),
  clientTotalMs: duration,
  serverTotalMs: duration.nullish(),
  authMs: duration.nullish(),
  databaseRoundtripMs: duration.nullish(),
  storageRoundtripMs: duration.nullish(),
  livekitRoundtripMs: duration.nullish(),
});

export async function POST(request: NextRequest) {
  return withRouteAuth(request, async ({ user, createAdminClient }) => {
    const parsed = measurement.safeParse(await jsonObject(request, 1024));
    if (!parsed.success) return error(400, "INVALID_REQUEST", "Invalid request");
    const value = parsed.data;
    const phases = [
      value.authMs,
      value.databaseRoundtripMs,
      value.storageRoundtripMs,
      value.livekitRoundtripMs,
    ];
    if (value.serverTotalMs == null && phases.some((phase) => phase != null)) {
      return error(400, "INVALID_REQUEST", "Invalid request");
    }
    const result = await createAdminClient().rpc("record_performance_request_timing", {
      p_actor: user.id,
      p_environment: performanceEnvironment(),
      p_operation: value.operation,
      p_outcome: value.outcome,
      p_client_total_ms: value.clientTotalMs,
      p_server_total_ms: nullable(value.serverTotalMs ?? null),
      p_auth_ms: nullable(value.authMs ?? null),
      p_database_roundtrip_ms: nullable(value.databaseRoundtripMs ?? null),
      p_storage_roundtrip_ms: nullable(value.storageRoundtripMs ?? null),
      p_livekit_roundtrip_ms: nullable(value.livekitRoundtripMs ?? null),
    });
    if (result.error?.code === "P0001") return error(429, "RATE_LIMITED", "Too many measurements");
    if (result.error) return error(503, "SERVICE_UNAVAILABLE", "Service unavailable");
    return new Response(null, { status: 204 });
  });
}
