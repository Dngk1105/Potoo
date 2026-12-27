const KEY = "potoo-diag";

/** On with `?diag=1` in the address, off with `?diag=0`; remembered, because pages of a room drop it. */
function isWanted(): boolean {
  try {
    const asked = new URLSearchParams(location.search).get("diag");
    if (asked !== null) localStorage.setItem(KEY, asked);
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export type Figures = {
  masks: number;
  draws: number;
  costMs: number | null;
  free: boolean;
  place: string;
  videos: readonly (HTMLVideoElement | undefined)[];
};

/** Numbers of this device in a corner, for a screenshot from somebody whose phone is slow. Null when off. */
export function createReadout() {
  if (!isWanted()) return null;
  const box = document.createElement("pre");
  box.setAttribute("aria-hidden", "true");
  box.dataset.slot = "stage-readout";
  box.className =
    "pointer-events-none fixed left-1 top-1 z-50 rounded-md bg-toast/80 p-1.5 text-[10px] leading-tight text-toast-ink";
  document.body.append(box);
  let last = { at: performance.now(), masks: 0, draws: 0 };
  return {
    show({ masks, draws, costMs, free, place, videos }: Figures) {
      const at = performance.now();
      const seconds = (at - last.at) / 1000;
      if (seconds < 1) return;
      const rate = (now: number, before: number) => ((now - before) / seconds).toFixed(1);
      const sizes = videos.map((video) =>
        video ? `${video.videoWidth}x${video.videoHeight}` : "-",
      );
      box.textContent = [
        `cut ${place} ${costMs?.toFixed(0) ?? "?"}ms ${rate(masks, last.masks)}/s${free ? " free" : ""}`,
        `draw ${rate(draws, last.draws)}/s`,
        `video ${sizes.join(" ")}`,
        `cores ${navigator.hardwareConcurrency} dpr ${devicePixelRatio}`,
        navigator.userAgent.replace(/^Mozilla\/5\.0 /, "").slice(0, 90),
      ].join("\n");
      last = { at, masks, draws };
    },
    close: () => box.remove(),
  };
}
