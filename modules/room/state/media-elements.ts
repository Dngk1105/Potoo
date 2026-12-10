import type { RemoteMediaTrack } from "@/core/contracts";

/**
 * One <video> per person, kept for the whole call. Screens do not create video elements; they move
 * this one into their layout. An element that stays attached never shows black on a page change,
 * and LiveKit does not pause and restart the track.
 */
export type MediaElements = {
  get(identity: string): HTMLVideoElement | undefined;
  /** Own camera; null removes it. */
  /** `mirrored`: the front camera acts like a mirror, the back one shows the world as it is. */
  setLocal(identity: string, stream: MediaStream | null, mirrored?: boolean): void;
  /** The picture a worker machine made of this person (picture above, mask below), if there is one. */
  getProcessed?(identity: string): HTMLVideoElement | undefined;
  /** Make the elements match the remote tracks. `processed` are worker pictures, by person. */
  sync(
    videos: readonly RemoteMediaTrack[],
    audios: readonly RemoteMediaTrack[],
    processed?: readonly RemoteMediaTrack[],
  ): void;
  clear(): void;
};

type Attached<E extends HTMLMediaElement> = { element: E; tracks: RemoteMediaTrack };

function play(element: HTMLMediaElement) {
  // Rejected when the browser wants a tap first; resumeAudio retries on the next one.
  void element.play().catch(() => {});
}

/** Not shown; the picture is only read from it. Kept in-viewport with tiny opacity so Safari decodes it. */
function createProcessedVideo(identity: string): HTMLVideoElement {
  const video = createVideo();
  video.style.cssText =
    "position:fixed;left:0;top:0;width:2px;height:2px;opacity:0.01;pointer-events:none";
  video.setAttribute("aria-hidden", "true");
  video.setAttribute("data-slot", "worker-video");
  video.setAttribute("data-user-id", identity);
  document.body.appendChild(video);
  return video;
}

function createVideo(): HTMLVideoElement {
  const video = document.createElement("video");
  video.autoplay = true;
  video.muted = true;
  video.playsInline = true;
  video.className = "size-full object-cover";
  return video;
}

export function createMediaElements(): MediaElements {
  const videos = new Map<string, HTMLVideoElement>();
  const remoteVideos = new Map<string, Attached<HTMLVideoElement>>();
  const remoteAudios = new Map<string, Attached<HTMLAudioElement>>();
  const remoteProcessed = new Map<string, Attached<HTMLVideoElement>>();

  function resumeAudio() {
    for (const { element } of remoteAudios.values()) if (element.paused) play(element);
  }

  function syncKind<E extends HTMLMediaElement>(
    attached: Map<string, Attached<E>>,
    tracks: readonly RemoteMediaTrack[],
    create: (identity: string) => E,
    onRemove: (identity: string) => void,
  ) {
    const wanted = new Map(tracks.map((track) => [track.participantIdentity, track]));
    for (const [identity, current] of attached) {
      if (wanted.get(identity)?.trackId === current.tracks.trackId) continue;
      current.tracks.detach(current.element);
      if (wanted.has(identity)) continue;
      attached.delete(identity);
      current.element.remove();
      onRemove(identity);
    }
    for (const [identity, track] of wanted) {
      const current = attached.get(identity);
      if (current?.tracks.trackId === track.trackId) continue;
      // A new track of the same person goes into the same element, so its place on screen holds.
      const element = current?.element ?? create(identity);
      track.attach(element);
      attached.set(identity, { element, tracks: track });
      play(element);
    }
  }

  return {
    get: (identity) => videos.get(identity),
    getProcessed: (identity) => remoteProcessed.get(identity)?.element,
    setLocal(identity, stream, mirrored = true) {
      if (!stream) {
        const element = videos.get(identity);
        videos.delete(identity);
        if (element) element.srcObject = null;
        element?.remove();
        return;
      }
      const element = videos.get(identity) ?? createVideo();
      // People expect their own preview to act like a mirror.
      element.classList.toggle("-scale-x-100", mirrored);
      element.srcObject = stream;
      videos.set(identity, element);
      play(element);
    },
    sync(videoTracks, audioTracks, processedTracks = []) {
      syncKind(remoteVideos, videoTracks, createVideo, (identity) => videos.delete(identity));
      syncKind(remoteProcessed, processedTracks, createProcessedVideo, () => {});
      for (const [identity, { element }] of remoteVideos) videos.set(identity, element);
      syncKind(
        remoteAudios,
        audioTracks,
        () => document.body.appendChild(document.createElement("audio")),
        () => {},
      );
      document.removeEventListener("pointerdown", resumeAudio);
      if (remoteAudios.size > 0) document.addEventListener("pointerdown", resumeAudio);
    },
    clear() {
      this.sync([], []);
      for (const element of videos.values()) {
        element.srcObject = null;
        element.remove();
      }
      videos.clear();
    },
  };
}
