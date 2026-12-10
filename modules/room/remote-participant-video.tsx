"use client";

import * as React from "react";
import type { RemoteMediaTrack } from "@/core/contracts";
import { cn } from "@/core/ui";
import type { BoothEffectId } from "./types";

export interface RemoteVideoAttachment {
  readonly element: HTMLVideoElement;
  readonly trackId: string;
  readonly mediaTrack: MediaStreamTrack;
  readonly remoteTrack: RemoteMediaTrack;
}

/**
 * Reconcile a LiveKit remote track with a `<video>` element without detaching/re-attaching
 * when snapshot refreshes create a new wrapper object for the same `(trackId, mediaTrack)`.
 */
export function syncRemoteVideoAttachment(
  current: RemoteVideoAttachment | null,
  element: HTMLVideoElement | null,
  track: RemoteMediaTrack | null,
): RemoteVideoAttachment | null {
  if (!element || !track) {
    if (current) {
      try {
        current.remoteTrack.detach(current.element);
      } catch {
        // Ignore detach errors when LiveKit has already disposed the remote track.
      }
    }
    return null;
  }

  if (
    current &&
    current.element === element &&
    current.trackId === track.trackId &&
    current.mediaTrack === track.track
  ) {
    if (element.paused && typeof element.play === "function") {
      void element.play().catch(() => {
        // Autoplay promise rejection is safe to ignore on muted inline previews.
      });
    }
    return current;
  }

  if (current) {
    try {
      current.remoteTrack.detach(current.element);
    } catch {
      // Ignore detach errors when LiveKit has already disposed the remote track.
    }
  }

  track.attach(element);
  if (typeof element.play === "function") {
    void element.play().catch(() => {
      // Autoplay promise rejection is safe to ignore on muted inline previews.
    });
  }

  return {
    element,
    trackId: track.trackId,
    mediaTrack: track.track,
    remoteTrack: track,
  };
}

export function RemoteParticipantVideo({
  identity,
  track,
  effectId = "original",
  dataSlot = "booth-remote-video",
  className,
  onRegisterVideo,
}: {
  identity: string;
  track: RemoteMediaTrack;
  effectId?: BoothEffectId;
  dataSlot?: string;
  className?: string;
  onRegisterVideo?: (identity: string, element: HTMLVideoElement | null) => void;
}) {
  const localRef = React.useRef<HTMLVideoElement | null>(null);
  const attachedRef = React.useRef<RemoteVideoAttachment | null>(null);
  const latestTrackRef = React.useRef(track);

  React.useEffect(() => {
    latestTrackRef.current = track;
  }, [track]);

  const { trackId, track: mediaTrack } = track;

  React.useEffect(() => {
    attachedRef.current = syncRemoteVideoAttachment(
      attachedRef.current,
      localRef.current,
      latestTrackRef.current,
    );
  }, [trackId, mediaTrack]);

  React.useEffect(() => {
    return () => {
      attachedRef.current = syncRemoteVideoAttachment(attachedRef.current, null, null);
    };
  }, []);

  const setRef = React.useCallback(
    (element: HTMLVideoElement | null) => {
      localRef.current = element;
      onRegisterVideo?.(identity, element);
    },
    [identity, onRegisterVideo],
  );

  return (
    <video
      ref={setRef}
      autoPlay
      muted
      playsInline
      data-slot={dataSlot}
      data-identity={identity}
      className={cn(
        "h-full w-full object-cover transition-all",
        effectId === "bw" && "grayscale contrast-110",
        className,
      )}
    />
  );
}
