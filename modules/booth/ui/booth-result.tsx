"use client";

import * as React from "react";
import Link from "next/link";
import { Download, Send } from "lucide-react";
import { Button, EmptyState, toast } from "@/core/ui";
import { LiveLook } from "@/modules/effects";
import {
  DeviceButtons,
  LeaveRoomButton,
  ParticipantTile,
  RejoinButton,
  RoomBar,
  useRoom,
} from "@/modules/room";
import { useOverlayUrl } from "@/modules/theme";
import {
  canSharePictures,
  saveStrip,
  sharePng,
  shotKey,
  stripPng,
  StripView,
  type StripDoc,
} from "@/modules/strip";
import { AgainControls } from "./again-controls";

const SAVE_LABELS = { no: "Lưu strip", busy: "Đang lưu…", saved: "Đã lưu" } as const;

type SaveState = keyof typeof SAVE_LABELS;

/** Keeps a copy in the person's own gallery. */
function useSave(stripId: string | null) {
  const [state, setState] = React.useState<SaveState>("no");

  async function save() {
    if (!stripId || state !== "no") return;
    setState("busy");
    const ok = await saveStrip(stripId).then(
      () => true,
      () => false,
    );
    setState(ok ? "saved" : "no");
    if (ok) toast({ title: "Đã lưu vào Gallery" });
    else toast({ title: "Chưa lưu được. Thử lại sau ít giây.", variant: "destructive" });
  }
  return { state, save };
}

type Photos = Pick<BoothResultProps, "shotUrls" | "maskUrls">;

/**
 * The picture to send, made ahead of the tap: Safari opens its share sheet only right after one.
 * Null until it is ready.
 */
function usePicture(doc: StripDoc, { shotUrls, maskUrls }: Photos, name: string) {
  const assetUrl = useOverlayUrl();
  const [picture, setPicture] = React.useState<File | null>(null);
  const draw = React.useEffectEvent(() =>
    stripPng(
      doc,
      {
        shot: (shot) => shotUrls[shotKey(shot)] ?? null,
        mask: (shot) => maskUrls[shotKey(shot)] ?? null,
        asset: assetUrl,
      },
      name,
    ),
  );
  const overlay = doc.frame.overlay && assetUrl(doc.frame.overlay);
  React.useEffect(() => {
    let left = false;
    draw().then(
      (file) => !left && setPicture(file),
      () => {},
    );
    return () => {
      left = true;
    };
  }, [doc, shotUrls, maskUrls, overlay]);
  return picture;
}

type SendButtonProps = Photos & { doc: StripDoc; name: string; onSent: () => void };

/** Into the group chat, or the phone's photos. */
function SendButton({ doc, name, onSent, ...photos }: SendButtonProps) {
  const picture = usePicture(doc, photos, name);
  const [busy, setBusy] = React.useState(false);
  const canShare = React.useSyncExternalStore(neverChanges, canSharePictures, () => false);

  async function send() {
    if (!picture) return;
    setBusy(true);
    const outcome = await sharePng(picture);
    setBusy(false);
    if (outcome === "downloaded") toast({ title: "Đã tải ảnh về máy" });
    if (outcome !== "cancelled") onSent();
  }

  return (
    <Button
      type="button"
      size="lg"
      data-slot="send-strip"
      disabled={!picture || busy}
      onClick={() => void send()}
    >
      {canShare ? <Send aria-hidden="true" /> : <Download aria-hidden="true" />}
      {canShare ? "Lưu và gửi ảnh" : "Lưu và tải ảnh"}
    </Button>
  );
}

/** Everyone, still there to laugh at the pictures. */
function Friends() {
  const { info, presence, connection, userId: self, camera, devices, toggleDevice } = useRoom();
  return (
    <aside aria-label="Cuộc gọi" className="flex w-full flex-col gap-2 lg:w-60">
      <div className="grid grid-cols-4 gap-2 lg:grid-cols-1">
        {info.members.map(({ userId }) => (
          <LiveLook
            key={userId}
            look={presence[userId]?.look}
            video={connection.video(userId)}
            mirrored={userId === self && camera.facing === "user"}
          >
            <ParticipantTile userId={userId} compact />
          </LiveLook>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <DeviceButtons status={devices} onToggle={toggleDevice} />
      </div>
    </aside>
  );
}

const neverChanges = () => () => {};

function Cancelled({ leftNames, onLeave }: { leftNames: readonly string[]; onLeave: () => void }) {
  const why =
    leftNames.length > 0
      ? `${leftNames.join(", ")} đã rời room.`
      : "Host đã huỷ, hoặc có round chụp hỏng quá nhiều lần.";
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-4 py-8">
      <EmptyState
        headingAs="h1"
        title="Session đã huỷ"
        description={`${why} Không có strip nào được tạo. Về lobby, READY lại rồi chụp session mới.`}
        action={
          <Button type="button" data-slot="booth-leave" onClick={onLeave}>
            Về lobby
          </Button>
        }
      />
    </main>
  );
}

export type BoothResultProps = {
  /** Null when the session was cancelled. */
  doc: StripDoc | null;
  stripId: string | null;
  /** Who was in the session and is not in the room any more. */
  leftNames: readonly string[];
  shotUrls: Readonly<Record<string, string>>;
  maskUrls: Readonly<Record<string, string>>;
  onLeave: () => void;
};

/** The whole group looks at the strip that just came out. */
export function BoothResult({
  doc,
  stripId,
  leftNames,
  shotUrls,
  maskUrls,
  onLeave,
}: BoothResultProps) {
  const { info } = useRoom();
  const assetUrl = useOverlayUrl();
  const { state, save } = useSave(stripId);
  if (!doc) return <Cancelled leftNames={leftNames} onLeave={onLeave} />;

  return (
    <main
      data-slot="booth-result"
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-3 px-4 py-3 sm:gap-4 sm:px-6 sm:py-5"
    >
      <RoomBar
        title={
          <h1 className="font-display text-2xl leading-tight sm:text-4xl">
            Strip của cả nhóm đây!
          </h1>
        }
      >
        <RejoinButton />
        <LeaveRoomButton />
      </RoomBar>
      <div className="flex flex-1 flex-col items-center gap-3 lg:flex-row lg:items-start lg:gap-8">
        <Friends />
        <div className="flex min-w-0 justify-center lg:flex-1">
          <div className="animate-print rounded-md bg-sticker p-2 shadow-xl motion-reduce:animate-none">
            <StripView
              doc={doc}
              shotUrls={shotUrls}
              maskUrls={maskUrls}
              assetUrl={assetUrl}
              label={`Strip của ${info.members.map(({ name }) => name).join(", ")}`}
              className="h-[46dvh] w-auto max-w-full border-0 lg:h-[74dvh]"
            />
          </div>
        </div>
        <div className="flex w-full max-w-md flex-col gap-2 lg:w-60">
          <SendButton
            doc={doc}
            shotUrls={shotUrls}
            maskUrls={maskUrls}
            name={`photobooth-${stripId?.slice(0, 8) ?? "strip"}`}
            onSent={() => void save()}
          />
          <div className="grid grid-cols-2 items-start gap-2 lg:grid-cols-1">
            <Button
              type="button"
              size="lg"
              variant="outline"
              data-slot="save-strip"
              disabled={state !== "no" || !stripId}
              onClick={() => void save()}
            >
              {SAVE_LABELS[state]}
            </Button>
            <AgainControls onLeave={onLeave} />
          </div>
          <p className="text-center text-sm text-muted-foreground lg:text-left">
            Chưa ưng? Chụp lại ra strip mới, strip này vẫn còn.
          </p>
          <div className="grid grid-cols-2 items-start gap-2 lg:grid-cols-1">
            <Button type="button" variant="ghost" data-slot="booth-leave" onClick={onLeave}>
              Về lobby
            </Button>
            <Button asChild variant="ghost">
              <Link href={`/room/${info.id}/gallery`}>Gallery của room</Link>
            </Button>
          </div>
        </div>
      </div>
    </main>
  );
}
