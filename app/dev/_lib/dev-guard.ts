import { notFound } from "next/navigation";

export type DevSandboxEnv = Readonly<Record<string, string | undefined>>;

/**
 * Determine whether /dev/* sandboxes are exposed in the current runtime environment.
 * Always disabled on Vercel production; enabled on localhost dev, test, and Vercel preview.
 */
export function isDevSandboxEnabled(env: DevSandboxEnv = process.env): boolean {
  if (env.VERCEL_ENV === "production") {
    return false;
  }
  if (env.VERCEL_ENV === "preview" || env.VERCEL_ENV === "development") {
    return true;
  }
  if (env.NODE_ENV !== "production") {
    return true;
  }
  return env.ALLOW_DEV_SANDBOX === "1";
}

/** Abort rendering with a 404 when /dev/* is accessed in a production environment. */
export function assertDevSandboxEnabled(env: DevSandboxEnv = process.env): void {
  if (!isDevSandboxEnabled(env)) {
    notFound();
  }
}
