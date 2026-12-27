import {
  DisconnectReason,
  Room,
  RoomEvent as LiveKitEvent,
  Track,
  VideoQuality,
  type Participant,
  type RemoteTrackPublication,
} from "livekit-client";
import {
  isWorkerIdentity,
  processedTrackOwner,
  type RemoteMediaTrack,
  type RoomBus,
  type RoomEvent,
  type RoomEventPayloads,
  type RoomEventSender,
  type RoomParticipant,
  type RoomPort,
} from "@/core/contracts";
import { reportPerformance } from "../performance";
import { startVideoStats } from "./network-stats";
import {
  decodeRoomPacket,
  encodeRoomPacket,
  decodeSignedStartShot,
  encodeSignedStartShot,
} from "./room-packet";

/** The token endpoint is not specified yet; the caller supplies server-issued credentials. */
export type RealRealtimeOptions = {
  getCredentials: (roomId: string) => Promise<{ url: string; token: string }>;
  issueStartShot?: (roomId: string, payload: RoomEventPayloads["START_SHOT"]) => Promise<string>;
  preverifyStartShot?: (roomId: string, envelope: string) => Promise<void>;
  verifyStartShot?: (
    roomId: string,
    envelope: string,
  ) => Promise<{ payload: RoomEventPayloads["START_SHOT"]; sender: RoomEventSender }>;
};

function verifiedShot(
  value: unknown,
): { payload: RoomEventPayloads["START_SHOT"]; sender: RoomEventSender } | undefined {
  if (!value || typeof value !== "object") return;
  const { payload, sender } = value as { payload?: unknown; sender?: unknown };
  if (!payload || typeof payload !== "object" || !sender || typeof sender !== "object") return;
  const p = payload as Record<string, unknown>;
  const s = sender as Record<string, unknown>;
  if (
    typeof p.sessionId !== "string" ||
    !p.sessionId ||
    typeof p.requestId !== "string" ||
    !p.requestId ||
    typeof p.round !== "number" ||
    !Number.isFinite(p.round) ||
    typeof p.delayMs !== "number" ||
    !Number.isFinite(p.delayMs) ||
    typeof s.identity !== "string" ||
    !s.identity ||
    s.role !== "host"
  )
    return;
  return {
    payload: {
      sessionId: p.sessionId,
      requestId: p.requestId,
      round: p.round,
      delayMs: p.delayMs,
      ...(typeof p.attempt === "number" && { attempt: p.attempt }),
    },
    sender: { identity: s.identity, role: "host" },
  };
}

function participantSnapshot(participant: Participant): RoomParticipant | undefined {
  const role = participant.attributes.role;
  if (role !== "host" && role !== "member") return;
  return { identity: participant.identity, attributes: { ...participant.attributes, role } };
}

/**
 * The camera is published at 1280x720 because shots come from the same track, but a call tile only
 * needs the middle layer (360p). Nobody asking for the top layer makes dynacast stop sending it.
 */
function capCallQuality(
  publication: RemoteTrackPublication | undefined,
  participant?: Participant,
) {
  if (publication?.kind !== "video") return;
  if (participant && isWorkerIdentity(participant.identity)) {
    if (typeof publication.setEnabled === "function") publication.setEnabled(true);
    if (typeof publication.setVideoQuality === "function")
      publication.setVideoQuality(VideoQuality.HIGH);
    return;
  }
  publication.setVideoQuality(VideoQuality.MEDIUM);
}

function workerTrackOwner(participant: Participant, trackName: string): string | undefined {
  if (participant.attributes.role !== "worker") return undefined;
  const owner = processedTrackOwner(trackName);
  const assigned = participant.attributes.userId?.toLowerCase();
  return owner && assigned === owner ? owner : undefined;
}

/**
 * Subscribed, live and unmuted tracks of one kind. `people` is everyone else in the room, workers
 * left out; `workers` is only the processed pictures, each credited to the person it shows.
 */
function liveRemoteTracks(
  connection: Room | undefined,
  kind: TrackKindName,
  from: "people" | "workers" = "people",
): RemoteMediaTrack[] {
  if (!connection) return [];
  const wantWorkers = from === "workers";
  return [...connection.remoteParticipants.values()].flatMap((participant) =>
    [...participant.trackPublications.values()].flatMap((publication) => {
      if (isWorkerIdentity(participant.identity) !== wantWorkers) return [];
      const owner = wantWorkers ? workerTrackOwner(participant, publication.trackName) : undefined;
      if (wantWorkers && !owner) return [];
      const remoteTrack = publication.track;
      const mediaTrack = remoteTrack?.mediaStreamTrack;
      if (
        !remoteTrack ||
        (resolveTrackKind(publication) ?? resolveTrackKind(mediaTrack)) !== kind ||
        publication.isMuted ||
        mediaTrack?.readyState !== "live"
      )
        return [];
      return {
        participantIdentity: owner ?? participant.identity,
        trackId: publication.trackSid,
        track: mediaTrack,
        attach: (element: HTMLMediaElement) => {
          if (wantWorkers) {
            // Bypass remoteTrack.attach so LiveKit adaptiveStream does not pause the hidden 2px video.
            if (typeof publication.setEnabled === "function") publication.setEnabled(true);
            element.srcObject = new MediaStream([mediaTrack]);
            return;
          }
          remoteTrack.attach(element);
        },
        detach: (element: HTMLMediaElement) => {
          if (wantWorkers) {
            element.srcObject = null;
            return;
          }
          remoteTrack.detach(element);
        },
      };
    }),
  );
}

type TrackKindName = "audio" | "video";

function isTrackEnded(track: MediaStreamTrack): boolean {
  return track.readyState === "ended";
}

function resolveTrackKind(value: { kind?: string } | undefined): TrackKindName | undefined {
  const kind = value?.kind;
  if (!kind) return undefined;
  const videoKind = Track?.Kind?.Video ?? "video";
  const audioKind = Track?.Kind?.Audio ?? "audio";
  if (kind === videoKind || kind === "video") return "video";
  if (kind === audioKind || kind === "audio") return "audio";
  return undefined;
}

function resolvePublishSource(kind: TrackKindName | undefined): Track.Source | undefined {
  if (kind === "video") {
    return (Track?.Source?.Camera ?? "camera") as Track.Source;
  }
  if (kind === "audio") {
    return (Track?.Source?.Microphone ?? "microphone") as Track.Source;
  }
  return undefined;
}

type PublicationLike = {
  kind?: string;
  isMuted?: boolean;
  track?: { mediaStreamTrack?: MediaStreamTrack };
};

type LocalParticipantWithTracks = {
  trackPublications?: Map<string, PublicationLike>;
  publishTrack: (
    track: MediaStreamTrack,
    options?: { source?: Track.Source },
  ) => Promise<PublicationLike | undefined>;
  unpublishTrack?: (track: unknown, stopOnUnpublish?: boolean) => Promise<unknown>;
};

/** Create a room and bus sharing one LiveKit connection. */
export function createRealRealtime({
  getCredentials,
  issueStartShot,
  preverifyStartShot,
  verifyStartShot,
}: RealRealtimeOptions): {
  room: RoomPort;
  bus: RoomBus;
} {
  let active: Room | undefined;
  let activeRoomId: string | undefined;
  let replaced = false;
  let generation = 0;
  let pendingTransitions = 0;
  let pendingVerifications = 0;
  const claimStates = new WeakMap<
    Room,
    { pending: Map<string, Promise<boolean>>; delivered: Set<string> }
  >();
  const isCurrent = (connection: Room, roomId: string, version: number) =>
    pendingTransitions === 0 &&
    active === connection &&
    activeRoomId === roomId &&
    generation === version;
  async function claim(connection: Room, roomId: string, version: number, envelope: string) {
    if (!verifyStartShot || pendingVerifications >= 16 || !isCurrent(connection, roomId, version))
      return false;
    pendingVerifications++;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      const result = verifiedShot(
        await Promise.race([
          verifyStartShot(roomId, envelope),
          new Promise<never>((_, reject) => {
            timeout = setTimeout(
              () => reject(new Error("START_SHOT verification timed out")),
              8000,
            );
          }),
        ]),
      );
      if (!result || !isCurrent(connection, roomId, version)) return false;
      deliveries.dispatchEvent(
        new CustomEvent("START_SHOT", {
          detail: { event: { type: "START_SHOT", payload: result.payload }, sender: result.sender },
        }),
      );
      return true;
    } catch {
      // Verification and claim failures never dispatch an event.
      return false;
    } finally {
      if (timeout !== undefined) clearTimeout(timeout);
      pendingVerifications--;
    }
  }
  function claimOnce(
    connection: Room,
    roomId: string,
    version: number,
    envelope: string,
  ): Promise<boolean> {
    const state = claimStates.get(connection);
    if (!state || !isCurrent(connection, roomId, version)) return Promise.resolve(false);
    if (state.delivered.has(envelope)) return Promise.resolve(true);
    const existing = state.pending.get(envelope);
    if (existing) return existing;
    const pending = claim(connection, roomId, version, envelope)
      .then((success) => {
        if (success && isCurrent(connection, roomId, version)) {
          state.delivered.add(envelope);
          if (state.delivered.size > 256)
            state.delivered.delete(state.delivered.values().next().value!);
        }
        return success;
      })
      .finally(() => {
        state.pending.delete(envelope);
      });
    state.pending.set(envelope, pending);
    return pending;
  }
  let operations = Promise.resolve();
  let trackOperations = Promise.resolve();
  const changes = new Set<() => void>();
  const trackChanges = new Set<() => void>();
  const deliveries = new EventTarget();
  const localTrackWatchers = new WeakMap<Room, Map<MediaStreamTrack, () => void>>();
  const desiredLocalTracks = new WeakMap<Room, Map<TrackKindName, MediaStreamTrack>>();
  const statsByRoom = new WeakMap<Room, ReturnType<typeof startVideoStats>>();
  const notify = () => changes.forEach((listener) => listener());
  const notifyTracks = () => trackChanges.forEach((listener) => listener());
  const enqueue = (operation: () => Promise<void>) => {
    const result = operations.then(operation);
    operations = result.catch(() => {});
    return result;
  };
  const enqueueTrackOp = <T>(operation: () => Promise<T>): Promise<T> => {
    const result = trackOperations.then(operation);
    trackOperations = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  };
  function localParticipantOf(connection: Room): LocalParticipantWithTracks {
    return connection.localParticipant as unknown as LocalParticipantWithTracks;
  }
  function releaseLocalTrackWatchers(connection: Room, targetTrack?: MediaStreamTrack) {
    const watchers = localTrackWatchers.get(connection);
    if (!watchers) return;
    if (targetTrack) {
      const cleanup = watchers.get(targetTrack);
      if (cleanup) {
        watchers.delete(targetTrack);
        cleanup();
      }
      return;
    }
    for (const cleanup of watchers.values()) {
      cleanup();
    }
    watchers.clear();
    desiredLocalTracks.get(connection)?.clear();
  }
  function isTrackPublishedLive(connection: Room, track: MediaStreamTrack): boolean {
    if (track.readyState === "ended") return false;
    const publications = localParticipantOf(connection).trackPublications;
    if (!publications || typeof publications.values !== "function") return false;
    for (const publication of publications.values()) {
      if (
        publication.track?.mediaStreamTrack === track &&
        !publication.isMuted &&
        track.readyState === "live"
      ) {
        return true;
      }
    }
    return false;
  }
  async function unpublishConflictingLocalTracks(
    connection: Room,
    kind: TrackKindName | undefined,
    keepTrack?: MediaStreamTrack,
  ) {
    const localParticipant = localParticipantOf(connection);
    const publications = localParticipant.trackPublications;
    const unpublish = localParticipant.unpublishTrack;
    if (
      !publications ||
      typeof publications.values !== "function" ||
      typeof unpublish !== "function"
    ) {
      return;
    }
    for (const publication of [...publications.values()]) {
      const pubMediaTrack = publication.track?.mediaStreamTrack;
      const pubKind = resolveTrackKind(publication) ?? resolveTrackKind(pubMediaTrack);
      const matchesKind = kind === undefined || pubKind === undefined || pubKind === kind;
      const isKeptLive =
        keepTrack !== undefined &&
        pubMediaTrack === keepTrack &&
        keepTrack.readyState === "live" &&
        !publication.isMuted;
      if (!matchesKind || isKeptLive) continue;
      const target = publication.track ?? pubMediaTrack;
      if (!target) continue;
      if (pubMediaTrack) {
        releaseLocalTrackWatchers(connection, pubMediaTrack);
      }
      try {
        await unpublish.call(localParticipant, target, false);
      } catch {
        // Ignore unpublish errors from already-closed tracks or stale publications.
      }
    }
  }
  function watchLocalTrackLifecycle(
    connection: Room,
    track: MediaStreamTrack,
    publishedTrack: unknown,
  ) {
    let watchers = localTrackWatchers.get(connection);
    if (!watchers) {
      watchers = new Map();
      localTrackWatchers.set(connection, watchers);
    }
    if (watchers.has(track)) return;

    const kind = resolveTrackKind(track);
    let cleaned = false;
    let restoreStop: (() => void) | undefined;

    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      if (typeof track.removeEventListener === "function") {
        track.removeEventListener("ended", onTrackStoppedOrEnded);
      }
      restoreStop?.();
      restoreStop = undefined;
      watchers?.delete(track);
    };

    const onTrackStoppedOrEnded = () => {
      cleanup();
      if (kind) {
        const desired = desiredLocalTracks.get(connection);
        if (desired?.get(kind) === track) {
          desired.delete(kind);
        }
      }
      if (active !== connection) return;
      void enqueueTrackOp(async () => {
        if (active !== connection) return;
        const localParticipant = localParticipantOf(connection);
        const unpublish = localParticipant.unpublishTrack;
        if (typeof unpublish !== "function") return;
        let matchingPubTrack: unknown;
        const publications = localParticipant.trackPublications;
        if (publications && typeof publications.values === "function") {
          for (const publication of publications.values()) {
            if (publication.track?.mediaStreamTrack === track) {
              matchingPubTrack = publication.track;
              break;
            }
          }
          if (!matchingPubTrack) {
            if (active === connection) notifyTracks();
            return;
          }
        } else {
          matchingPubTrack = publishedTrack ?? track;
        }
        try {
          await unpublish.call(localParticipant, matchingPubTrack, false);
        } catch {
          // Track may already be unpublished.
        }
        if (active === connection) notifyTracks();
      });
    };

    if (typeof track.addEventListener === "function") {
      track.addEventListener("ended", onTrackStoppedOrEnded);
    }

    if (typeof track.stop === "function") {
      const originalStop = track.stop;
      const hadOwnStop = Object.prototype.hasOwnProperty.call(track, "stop");
      const ownDescriptor = hadOwnStop ? Object.getOwnPropertyDescriptor(track, "stop") : undefined;
      restoreStop = () => {
        try {
          if (hadOwnStop && ownDescriptor) {
            Object.defineProperty(track, "stop", ownDescriptor);
          } else {
            delete (track as Partial<MediaStreamTrack>).stop;
          }
        } catch {
          // Ignore non-configurable mock tracks.
        }
      };
      try {
        Object.defineProperty(track, "stop", {
          configurable: true,
          writable: true,
          value: function wrappedStop(this: MediaStreamTrack) {
            restoreStop?.();
            restoreStop = undefined;
            originalStop.call(this);
            onTrackStoppedOrEnded();
          },
        });
      } catch {
        restoreStop = undefined;
      }
    }

    watchers.set(track, cleanup);
  }
  function requireRoom(): Room {
    if (!active) throw new Error("Join a room before using realtime.");
    return active;
  }
  function bind(connection: Room) {
    let reconnectStarted: number | null = null;
    let signalReconnectStarted: number | null = null;
    let preverifyTail: Promise<void> = Promise.resolve();
    let claimTail: Promise<void> = Promise.resolve();
    let queuedClaims = 0;
    let pendingPreverifications = 0;
    let waitingPackets = 0;
    const queuedEnvelopes = new Set<string>();
    const state = { pending: new Map<string, Promise<boolean>>(), delivered: new Set<string>() };
    claimStates.set(connection, state);
    desiredLocalTracks.set(connection, new Map());
    const changed = () => {
      if (active === connection) notify();
    };
    const onTracksChanged = () => {
      if (active === connection) notifyTracks();
    };
    connection.on(LiveKitEvent.ParticipantConnected, changed);
    connection.on(LiveKitEvent.ParticipantDisconnected, () => {
      changed();
      onTracksChanged();
    });
    connection.on(LiveKitEvent.ParticipantAttributesChanged, changed);
    connection.on(LiveKitEvent.SignalReconnecting, () => {
      if (active !== connection || signalReconnectStarted !== null) return;
      signalReconnectStarted = performance.now();
      reportPerformance("room_signal_interrupt", 1);
    });
    connection.on(LiveKitEvent.Reconnecting, () => {
      if (active !== connection || reconnectStarted !== null) return;
      reconnectStarted = performance.now();
      reportPerformance("room_disconnect", 1);
    });
    connection.on(LiveKitEvent.Reconnected, () => {
      changed();
      if (active !== connection) return;
      if (reconnectStarted !== null) {
        reportPerformance("room_reconnect_ms", performance.now() - reconnectStarted);
        reconnectStarted = null;
      }
      if (signalReconnectStarted !== null) {
        reportPerformance("room_signal_reconnect_ms", performance.now() - signalReconnectStarted);
        signalReconnectStarted = null;
      }
      notifyTracks();
      const desired = desiredLocalTracks.get(connection);
      if (desired && desired.size > 0) {
        for (const [kind, localTrack] of [...desired.entries()]) {
          if (localTrack.readyState === "live") {
            if (!isTrackPublishedLive(connection, localTrack)) {
              void room.publishTrack(localTrack).catch(() => {});
            }
          } else {
            desired.delete(kind);
          }
        }
      }
    });
    if (LiveKitEvent.TrackSubscribed) {
      connection.on(LiveKitEvent.TrackSubscribed, (track, publication, participant) => {
        capCallQuality(publication, participant);
        if (track?.kind === Track.Kind.Video) statsByRoom.get(connection)?.prime(track);
        onTracksChanged();
      });
    }
    if (LiveKitEvent.TrackUnsubscribed) {
      connection.on(LiveKitEvent.TrackUnsubscribed, onTracksChanged);
    }
    if (LiveKitEvent.TrackPublished) {
      connection.on(LiveKitEvent.TrackPublished, onTracksChanged);
    }
    if (LiveKitEvent.TrackUnpublished) {
      connection.on(LiveKitEvent.TrackUnpublished, onTracksChanged);
    }
    if (LiveKitEvent.TrackMuted) {
      connection.on(LiveKitEvent.TrackMuted, onTracksChanged);
    }
    if (LiveKitEvent.TrackUnmuted) {
      connection.on(LiveKitEvent.TrackUnmuted, onTracksChanged);
    }
    if (LiveKitEvent.LocalTrackPublished) {
      connection.on(LiveKitEvent.LocalTrackPublished, onTracksChanged);
    }
    if (LiveKitEvent.LocalTrackUnpublished) {
      connection.on(LiveKitEvent.LocalTrackUnpublished, onTracksChanged);
    }
    connection.on(LiveKitEvent.Disconnected, (reason) => {
      statsByRoom.get(connection)?.stop();
      statsByRoom.delete(connection);
      releaseLocalTrackWatchers(connection);
      if (active !== connection) return;
      replaced = reason === DisconnectReason.DUPLICATE_IDENTITY;
      active = undefined;
      activeRoomId = undefined;
      generation++;
      notify();
      notifyTracks();
    });
    connection.on(LiveKitEvent.DataReceived, (packet, participant) => {
      if (active !== connection || !activeRoomId || pendingTransitions > 0) return;
      const envelope = decodeSignedStartShot(packet);
      if (envelope) {
        if (
          !preverifyStartShot ||
          !verifyStartShot ||
          pendingPreverifications >= 32 ||
          waitingPackets >= 32 ||
          queuedEnvelopes.has(envelope) ||
          state.pending.has(envelope) ||
          state.delivered.has(envelope)
        )
          return;
        const roomId = activeRoomId;
        const version = generation;
        pendingPreverifications++;
        waitingPackets++;
        const verification = Promise.resolve()
          .then(() => preverifyStartShot(roomId, envelope))
          .then(
            () => true,
            () => false,
          )
          .finally(() => {
            pendingPreverifications--;
          });
        let timer: ReturnType<typeof setTimeout>;
        const bounded = Promise.race([
          verification,
          new Promise<false>((resolve) => {
            timer = setTimeout(() => resolve(false), 8000);
          }),
        ]).finally(() => clearTimeout(timer));
        preverifyTail = preverifyTail
          .then(async () => {
            if (
              !(await bounded) ||
              !isCurrent(connection, roomId, version) ||
              queuedEnvelopes.has(envelope) ||
              state.pending.has(envelope) ||
              state.delivered.has(envelope)
            )
              return;
            if (queuedClaims >= 16 || pendingVerifications >= 16) return;
            queuedEnvelopes.add(envelope);
            queuedClaims++;
            claimTail = claimTail
              .then(async () => {
                await claimOnce(connection, roomId, version, envelope);
              })
              .finally(() => {
                queuedEnvelopes.delete(envelope);
                queuedClaims--;
              });
          })
          .finally(() => {
            waitingPackets--;
          });
        return;
      }
      if (!participant) return;
      const source = participantSnapshot(participant);
      if (!source) return;
      const sender: RoomEventSender = { identity: source.identity, role: source.attributes.role };
      const event = decodeRoomPacket(packet, sender);
      if (event)
        deliveries.dispatchEvent(new CustomEvent(event.type, { detail: { event, sender } }));
    });
  }
  const room: RoomPort = {
    join({ roomId }) {
      const transition = roomId !== activeRoomId || pendingTransitions > 0;
      if (transition) {
        generation++;
        pendingTransitions++;
      }
      const result = enqueue(async () => {
        if (!roomId) throw new Error("A room ID is required.");
        if (active && activeRoomId === roomId) return;
        const { url, token } = await getCredentials(roomId);
        const connection = new Room({
          adaptiveStream: true,
          dynacast: true,
          stopLocalTrackOnUnpublish: false,
        });
        replaced = false;
        bind(connection);
        try {
          await connection.connect(url, token);
        } catch (error) {
          await connection.disconnect(false);
          throw error;
        }
        const previous = active;
        active = connection;
        activeRoomId = roomId;
        statsByRoom.set(
          connection,
          startVideoStats(connection, () => active === connection),
        );
        try {
          if (previous) {
            statsByRoom.get(previous)?.stop();
            statsByRoom.delete(previous);
            releaseLocalTrackWatchers(previous);
            await previous.disconnect(false);
          }
        } finally {
          notify();
          notifyTracks();
        }
      });
      return result.finally(() => {
        if (transition) pendingTransitions--;
      });
    },
    leave() {
      generation++;
      pendingTransitions++;
      const result = enqueue(async () => {
        const connection = active;
        if (!connection) return;
        active = undefined;
        activeRoomId = undefined;
        statsByRoom.get(connection)?.stop();
        statsByRoom.delete(connection);
        releaseLocalTrackWatchers(connection);
        try {
          await connection.disconnect(false);
        } finally {
          notify();
          notifyTracks();
        }
      });
      return result.finally(() => {
        pendingTransitions--;
      });
    },
    wasReplaced: () => replaced,
    participants() {
      if (!active) return [];
      return [active.localParticipant, ...active.remoteParticipants.values()]
        .map(participantSnapshot)
        .filter((participant): participant is RoomParticipant => participant !== undefined);
    },
    onParticipantsChanged(listener) {
      const subscription = () => listener();
      changes.add(subscription);
      return () => {
        changes.delete(subscription);
      };
    },
    remoteTracks() {
      return liveRemoteTracks(active, "video");
    },
    remoteAudioTracks() {
      return liveRemoteTracks(active, "audio");
    },
    processedTracks() {
      return liveRemoteTracks(active, "video", "workers");
    },
    onRemoteTracksChanged(listener) {
      trackChanges.add(listener);
      return () => trackChanges.delete(listener);
    },
    publishTrack(track) {
      return enqueueTrackOp(async () => {
        const connection = requireRoom();
        const kind = resolveTrackKind(track);
        if (isTrackEnded(track)) {
          await unpublishConflictingLocalTracks(connection, kind);
          if (kind) {
            const desired = desiredLocalTracks.get(connection);
            if (desired?.get(kind) === track) desired.delete(kind);
          }
          if (active === connection) notifyTracks();
          return;
        }
        await unpublishConflictingLocalTracks(connection, kind, track);
        if (isTrackPublishedLive(connection, track)) {
          if (kind) desiredLocalTracks.get(connection)?.set(kind, track);
          watchLocalTrackLifecycle(connection, track, undefined);
          return;
        }
        const publishSource = resolvePublishSource(kind);
        const publication = publishSource
          ? await localParticipantOf(connection).publishTrack(track, { source: publishSource })
          : await localParticipantOf(connection).publishTrack(track);
        if (active !== connection || isTrackEnded(track)) {
          const localParticipant = localParticipantOf(connection);
          if (typeof localParticipant.unpublishTrack === "function") {
            try {
              await localParticipant.unpublishTrack(publication?.track ?? track, false);
            } catch {
              // Ignore teardown unpublish errors.
            }
          }
          return;
        }
        if (kind) {
          desiredLocalTracks.get(connection)?.set(kind, track);
        }
        watchLocalTrackLifecycle(connection, track, publication?.track);
      });
    },
  };
  const bus: RoomBus = {
    async send(event, options) {
      const connection = requireRoom();
      if (event.type === "START_SHOT") {
        if (!issueStartShot || !preverifyStartShot || !verifyStartShot || !activeRoomId)
          throw new Error("START_SHOT requires server authorization.");
        const roomId = activeRoomId;
        const version = generation;
        const envelope = await issueStartShot(roomId, event.payload);
        if (!isCurrent(connection, roomId, version)) throw new Error("Room connection changed.");
        await preverifyStartShot(roomId, envelope);
        if (!isCurrent(connection, roomId, version)) throw new Error("Room connection changed.");
        const packet = encodeSignedStartShot(envelope);
        await connection.localParticipant.publishData(packet, { reliable: true });
        if (!isCurrent(connection, roomId, version)) throw new Error("Room connection changed.");
        if (!(await claimOnce(connection, roomId, version, envelope))) {
          throw new Error("START_SHOT local verification failed after publish.");
        }
        return;
      }
      await connection.localParticipant.publishData(encodeRoomPacket(event), {
        reliable: !options?.lossy,
      });
    },
    on(type, listener) {
      const subscription = (message: Event) => {
        const { event, sender } = (
          message as CustomEvent<{ event: RoomEvent; sender: RoomEventSender }>
        ).detail;
        listener(event.payload as RoomEventPayloads[typeof type], sender);
      };
      deliveries.addEventListener(type, subscription);
      return () => deliveries.removeEventListener(type, subscription);
    },
  };
  return { room, bus };
}
