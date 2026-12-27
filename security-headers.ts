/** Where a service is reached: over HTTP, and over the WebSocket scheme that goes with it. */
function origins(url: string | undefined): { http: string[]; ws: string[] } {
  if (!url || !URL.canParse(url)) return { http: [], ws: [] };
  const { host, protocol } = new URL(url);
  const isSecure = protocol === "https:" || protocol === "wss:";
  return isSecure
    ? { http: [`https://${host}`], ws: [`wss://${host}`] }
    : { http: [`http://${host}`], ws: [`ws://${host}`] };
}

type Input = { supabaseUrl?: string; livekitUrl?: string; dev?: boolean };

/**
 * `script-src` keeps 'unsafe-inline': pages are prerendered, so there is no request to make a nonce
 * for, and Next.js puts its own inline scripts in them. What is left still stops scripts, frames and
 * connections of other sites.
 */
export function contentSecurityPolicy({ supabaseUrl, livekitUrl, dev = false }: Input): string {
  const supabase = origins(supabaseUrl);
  const livekit = origins(livekitUrl);
  // LiveKit Cloud sends the browser on to a server near it, under another name.
  const cloud = livekitUrl?.includes(".livekit.cloud")
    ? ["https://*.livekit.cloud", "wss://*.livekit.cloud"]
    : [];
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    // MediaPipe is WebAssembly. React uses eval in development only.
    "script-src": [
      "'self'",
      "'unsafe-inline'",
      "'wasm-unsafe-eval'",
      ...(dev ? ["'unsafe-eval'"] : []),
    ],
    "style-src": ["'self'", "'unsafe-inline'"],
    // Photos by signed URL, photos not uploaded yet, and the picture of the Google account.
    "img-src": ["'self'", "data:", "blob:", ...supabase.http, "https://*.googleusercontent.com"],
    "media-src": ["'self'", "blob:"],
    "font-src": ["'self'", "data:"],
    "worker-src": ["'self'", "blob:"],
    // The last one has the MediaPipe models.
    "connect-src": [
      "'self'",
      "blob:",
      ...supabase.http,
      ...supabase.ws,
      ...livekit.http,
      ...livekit.ws,
      ...cloud,
      ...(dev ? ["ws:"] : []),
      "https://storage.googleapis.com",
    ],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  return Object.entries(directives)
    .map(([name, sources]) => `${name} ${sources.join(" ")}`)
    .join("; ");
}

export function securityHeaders(input: Input): { key: string; value: string }[] {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(input) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    // For browsers that do not know frame-ancestors.
    { key: "X-Frame-Options", value: "DENY" },
    // Room and strip ids are in the path: other sites only get the origin.
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(self), microphone=(self), geolocation=(), payment=(), usb=()",
    },
  ];
}
