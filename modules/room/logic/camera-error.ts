import { mapMediaErrorToReason, type CameraPermissionErrorReason } from "@/core/ui";

/** Extract a normalized camera permission reason from direct or wrapped adapter errors. */
export function resolveCameraErrorReason(error: unknown): CameraPermissionErrorReason {
  const direct = mapMediaErrorToReason(error);
  if (direct !== "unknown") {
    return direct;
  }
  if (error && typeof error === "object" && "cause" in error) {
    return mapMediaErrorToReason((error as { cause?: unknown }).cause);
  }
  return "unknown";
}
