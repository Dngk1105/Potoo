"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserAuthClient, createSupabaseStorage } from "@/core/adapters";
import { lookOfShot, warmUpFaces } from "@/modules/effects";
import { shotMask } from "@/modules/group-slot";
import { useRoom, type RoomConnection } from "@/modules/room";
import { PLAIN_SOUND, useTheme } from "@/modules/theme";
import { cancelSession, fetchSession, fetchShotUrls } from "../data/session";
import { sendMask, sendShot } from "../data/send-shot";
import { createBoothRun } from "../state/booth-run";
import { playCues } from "../state/cues";
import { captureFrame, toJpeg } from "../state/capture";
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
    userId,
    countdownSeconds: room().settings.countdownSeconds,
    isHost: () => room().hostId === userId,
    isEveryoneHere: () => {
      const { info, presence } = connection.getSnapshot();
      const others = info.session?.memberIds.filter((id) => id !== userId) ?? [];
      return others.every((id) => presence[id]?.place === "booth");
    },
    fetchSession: () => fetchSession(client, sessionId),
    fetchShotUrls: (paths) => fetchShotUrls(client, paths),
    async capture(isShared) {
      const canvas = captureFrame(connection.video(userId));
      if (!canvas) return null;
      const worn = connection.getSnapshot().presence[userId]?.look;
      const [image, look] = await Promise.all([toJpeg(canvas), lookOfShot(canvas, worn)]);
      const person = { face: look.face ?? worn?.anchor ?? null, alone: worn?.alone ?? false };
      const mask = isShared ? await shotMask(canvas, person) : null;
      return image && { image, mask, look };
    },
    async send({ mask, ...shot }, signal) {
      const storage = createSupabaseStorage(client);
      try {
        // First, so that whoever sees the shot also finds its mask.
        if (mask) await sendMask(client, { sessionId, userId, ...shot }, mask);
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
  const { connection, userId, info } = useRoom();
  // Someone who leaves takes their name along.
  const [together] = React.useState(info.members);
  const [run] = React.useState(() => createRun(connection, sessionId, userId));
  // A "Chụp tiếp" from the session before has been answered by this one.
  React.useEffect(() => connection.setAgain(false), [connection]);
  const snapshot = React.useSyncExternalStore(run.subscribe, run.getSnapshot, run.getSnapshot);
  React.useEffect(() => {
    // Ready before the first photo.
    void warmUpFaces();
    return run.start();
  }, [run]);

  const sound = useTheme().theme?.manifest.sound ?? PLAIN_SOUND;
  React.useEffect(() => playCues(run, sound), [run, sound]);

  const { session, shotUrls, maskUrls, stage } = snapshot;
  if (session && (stage.kind === "done" || stage.kind === "cancelled"))
    return (
      <BoothResult
        doc={stage.kind === "done" ? session.doc : null}
        stripId={session.stripId}
        leftNames={together
          .filter(({ userId: id }) => !info.members.some((member) => member.userId === id))
          .map(({ name }) => name)}
        shotUrls={shotUrls}
        maskUrls={maskUrls}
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
