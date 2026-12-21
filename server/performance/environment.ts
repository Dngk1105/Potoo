import "server-only";

/** Classifies measurements from server configuration, never from a client payload. */
export function performanceEnvironment(): "local" | "preview" | "production" {
  if (process.env.VERCEL_ENV === "production") return "production";
  if (process.env.VERCEL_ENV === "preview") return "preview";
  return "local";
}
