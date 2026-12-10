"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserAuthClient, createSupabaseStorage } from "@/core/adapters";
import { useRoom, type RoomConnection } from "@/modules/room";
import { cancelSession, fetchSession, fetchShotUrls } from "../data/session";
import { sendShot } from "../data/send-shot";
import { createBoothRun } from "../state/booth-run";
import { captureFrame } from "../state/capture";
import { BoothResult } from "./booth-result";
import { BoothStage } from "./booth-stage";

function createRun(connection: RoomConnection, sessionId: string, userId: string) {
  const client = createSupabaseBrowserAuthClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
  );
  const room = () => connection.getSnapshot().info;
  return createBoothRun({
    sessionId,
    countdownSeconds: room().settings.countdownSeconds,
    isHost: () => room().hostId === userId,
    fetchSession: () => fetchSession(client, sessionId),
    fetchShotUrls: (paths) => fetchShotUrls(client, paths),
    capture: () => captureFrame(connection.video(userId)),
    async send(shot, signal) {
      const storage = createSupabaseStorage(client);
      try {
        return await sendShot(storage, { sessionId, userId, ...shot }, signal);
      } finally {
        storage.dispose();
      }
    },
    startShot: connection.startShot,
    onStartShot: connection.onStartShot,
    onNews: connection.onNews,
    announceShot: connection.announceShot,
    onOver: () => void connection.roomChanged(),
  });
}

function BoothSessionView({ sessionId, onLeave }: { sessionId: string; onLeave: () => void }) {
  const { connection, userId } = useRoom();
  const [run] = React.useState(() => createRun(connection, sessionId, userId));
  const snapshot = React.useSyncExternalStore(run.subscribe, run.getSnapshot, run.getSnapshot);
  React.useEffect(() => run.start(), [run]);

  const { session, shotUrls, stage } = snapshot;
  if (session && (stage.kind === "done" || stage.kind === "cancelled"))
    return (
      <BoothResult
        doc={stage.kind === "done" ? session.doc : null}
        stripId={session.stripId}
        shotUrls={shotUrls}
        onLeave={onLeave}
      />
    );
  return (
    <BoothStage
      snapshot={snapshot}
      onRetry={run.retry}
      onCancel={async () => {
        const ok = await cancelSession(sessionId);
        await connection.roomChanged();
        return ok;
      }}
    />
  );
}

function ToLobby({ roomId }: { roomId: string }) {
  const router = useRouter();
  React.useEffect(() => router.replace(`/room/${roomId}/lobby`), [router, roomId]);
  return null;
}

/** Where a session is taken. Someone with no session to be in goes to the lobby. */
export function BoothScreen() {
  const { info, userId } = useRoom();
  const running = info.session?.memberIds.includes(userId) ? info.session.id : null;
  // Outlives the session itself, so that everyone can look at the strip.
  const [sessionId, setSessionId] = React.useState(running);
  if (running && running !== sessionId) setSessionId(running);

  if (!sessionId) return <ToLobby roomId={info.id} />;
  return (
    <BoothSessionView key={sessionId} sessionId={sessionId} onLeave={() => setSessionId(null)} />
  );
}
