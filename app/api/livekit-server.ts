import "server-only";

import { isWorkerIdentity, WORKER_IDENTITY_PREFIX } from "./worker-identity";
import { AccessToken, RoomConfiguration, RoomServiceClient, TrackSource } from "livekit-server-sdk";

export type LiveKitRole = "host" | "member";

// Room names and identities are lowercase UUIDs so every caller addresses the same LiveKit room.

// Short TTL limits how long a leaked or stale token can be used to join; it is only checked on connect.
const LIVEKIT_TOKEN_TTL_SECONDS = 5 * 60;

/** How long a room nobody is connected to stays open. */
const EMPTY_ROOM_SECONDS = 5 * 60;

type LiveKitConfig = { wsUrl: string; httpUrl: string; apiKey: string; apiSecret: string };

export function liveKitConfig(): LiveKitConfig | null {
  const wsUrl = process.env.NEXT_PUBLIC_LIVEKIT_URL;
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  if (!wsUrl || !apiKey || !apiSecret || !/^wss?:\/\//i.test(wsUrl)) return null;
  try {
    const parsed = new URL(wsUrl);
    // Credentials in the URL would be sent to every browser.
    if (parsed.username || parsed.password) return null;
  } catch {
    return null;
  }
  return { wsUrl, httpUrl: wsUrl.replace(/^ws/i, "http"), apiKey, apiSecret };
}

export async function issueLiveKitToken(
  config: LiveKitConfig,
  input: { roomId: string; userId: string; role: LiveKitRole },
): Promise<string> {
  const token = new AccessToken(config.apiKey, config.apiSecret, {
    identity: input.userId,
    ttl: LIVEKIT_TOKEN_TTL_SECONDS,
    attributes: { role: input.role },
  });
  token.addGrant({
    room: input.roomId.toLowerCase(),
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
    canPublishSources: [TrackSource.CAMERA, TrackSource.MICROPHONE],
    // Members must not be able to rewrite their own `role` attribute.
    canUpdateOwnMetadata: false,
  });
  // The server default closes a room 20 seconds after the last person leaves.
  token.roomConfig = new RoomConfiguration({
    emptyTimeout: EMPTY_ROOM_SECONDS,
    departureTimeout: EMPTY_ROOM_SECONDS,
  });
  return token.toJwt();
}

// A worker only connects right after it got the token, so a minute is plenty.
const WORKER_TOKEN_TTL_SECONDS = 60;

/** Token for a worker machine: one room, one video track out, no data, no way to edit attributes. */
export async function issueWorkerToken(
  config: LiveKitConfig,
  input: { roomId: string; jobId: string; userId: string },
): Promise<string> {
  const token = new AccessToken(config.apiKey, config.apiSecret, {
    identity: `${WORKER_IDENTITY_PREFIX}${input.jobId}`,
    ttl: WORKER_TOKEN_TTL_SECONDS,
    attributes: { role: "worker", userId: input.userId },
  });
  token.addGrant({
    room: input.roomId.toLowerCase(),
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
    canPublishData: false,
    canPublishSources: [TrackSource.CAMERA],
    canUpdateOwnMetadata: false,
  });
  return token.toJwt();
}

export type LiveKitRoomService = {
  remove(roomId: string, userId: string): Promise<void>;
  setRole(roomId: string, userId: string, role: LiveKitRole): Promise<void>;
  /** People only: worker machines are left out. */
  identities(roomId: string): Promise<string[]>;
  /** Disconnects everyone and closes the LiveKit room. */
  close(roomId: string): Promise<void>;
};

// Errors for participants or rooms that are already gone count as success.
const isNotFound = (cause: unknown) =>
  typeof cause === "object" &&
  cause !== null &&
  ((cause as { status?: unknown }).status === 404 ||
    (cause as { code?: unknown }).code === "not_found");

function createLiveKitRoomService(config: LiveKitConfig): LiveKitRoomService {
  const client = new RoomServiceClient(config.httpUrl, config.apiKey, config.apiSecret);
  return {
    async remove(roomId, userId) {
      try {
        await client.removeParticipant(roomId.toLowerCase(), userId);
      } catch (cause) {
        if (!isNotFound(cause)) throw cause;
      }
    },
    async setRole(roomId, userId, role) {
      try {
        await client.updateParticipant(roomId.toLowerCase(), userId, { attributes: { role } });
      } catch (cause) {
        if (!isNotFound(cause)) throw cause;
      }
    },
    async identities(roomId) {
      try {
        return (await client.listParticipants(roomId.toLowerCase()))
          .map((p) => p.identity)
          .filter((identity) => !isWorkerIdentity(identity));
      } catch (cause) {
        if (isNotFound(cause)) return [];
        throw cause;
      }
    },
    async close(roomId) {
      try {
        await client.deleteRoom(roomId.toLowerCase());
      } catch (cause) {
        if (!isNotFound(cause)) throw cause;
      }
    },
  };
}

export function liveKitRoomService(): LiveKitRoomService | null {
  const config = liveKitConfig();
  return config ? createLiveKitRoomService(config) : null;
}

/** Ids of the rooms somebody is or just was connected to. Null when LiveKit does not say. */
export async function liveRoomIds(): Promise<string[] | null> {
  const config = liveKitConfig();
  if (!config) return null;
  try {
    const client = new RoomServiceClient(config.httpUrl, config.apiKey, config.apiSecret);
    const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
    return (await client.listRooms()).map(({ name }) => name).filter((name) => uuid.test(name));
  } catch {
    return null;
  }
}
