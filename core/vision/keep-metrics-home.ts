/**
 * MediaPipe reports its own usage to Google once a minute and has no switch for it; its README leaves
 * asking people for consent to the app. We do not ask, so the report is answered here and never leaves
 * the device. The Content-Security-Policy (security-headers.ts) would stop it too, with a console error.
 */
const METRICS_ORIGIN = "https://odml.pa.googleapis.com";

const done = new WeakSet<typeof fetch>();

function originOf(input: RequestInfo | URL): string | null {
  const url = input instanceof Request ? input.url : String(input);
  return URL.canParse(url) ? new URL(url).origin : null;
}

export function keepMetricsHome(scope: { fetch: typeof fetch } = globalThis) {
  if (done.has(scope.fetch)) return;
  const send = scope.fetch.bind(scope);
  const guarded: typeof fetch = (input, init) =>
    originOf(input) === METRICS_ORIGIN
      ? Promise.resolve(new Response(null, { status: 200 }))
      : send(input, init);
  done.add(guarded);
  scope.fetch = guarded;
}
