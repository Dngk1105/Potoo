"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Download, Send } from "lucide-react";
import { Button, Card, CardContent, EmptyState, toast } from "@/core/ui";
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

type SaveState = "no" | "busy" | "saved";

/** Keeps a copy in the person's own gallery. */
function useSave(stripId: string | null) {
  const t = useTranslations("booth.boothResult");
  const [state, setState] = React.useState<SaveState>("no");

  async function save() {
    if (!stripId || state !== "no") return;
    setState("busy");
    const ok = await saveStrip(stripId).then(
      () => true,
      () => false,
    );
    setState(ok ? "saved" : "no");
    if (ok) toast({ title: t("savedToast") });
    else toast({ title: t("saveFailedToast"), variant: "destructive" });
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
  const t = useTranslations("booth.sendButton");
  const tBurst = useTranslations("booth.burst");
  const picture = usePicture(doc, photos, name);
  const [busy, setBusy] = React.useState(false);
  const canShare = React.useSyncExternalStore(neverChanges, canSharePictures, () => false);

  async function send() {
    if (!picture) return;
    setBusy(true);
    const outcome = await sharePng(picture);
    setBusy(false);
    if (outcome === "downloaded") toast({ title: t("downloadedToast") });
    if (outcome !== "cancelled") onSent();
  }

  return (
    <Button
      type="button"
      size="lg"
      variant="mint"
      data-slot="send-strip"
      data-burst-label={tBurst("saved")}
      data-celebrate="true"
      disabled={!picture || busy}
      onClick={() => void send()}
    >
      {canShare ? <Send aria-hidden="true" /> : <Download aria-hidden="true" />}
      {canShare ? t("shareLabel") : t("downloadLabel")}
    </Button>
  );
}

/** Everyone, still there to laugh at the pictures. */
function Friends() {
  const t = useTranslations("booth.friends");
  const { info, presence, connection, userId: self, camera, devices, toggleDevice } = useRoom();
  return (
    <aside aria-label={t("callLabel")} className="flex w-full flex-col gap-2 lg:w-60">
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
  const t = useTranslations("booth.cancelled");
  const why =
    leftNames.length > 0 ? t("leftNote", { names: leftNames.join(", ") }) : t("cancelledNote");
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-4 py-8">
      <Card className="w-full max-w-[460px]">
        <CardContent className="py-2">
          <EmptyState
            headingAs="h1"
            title={t("title")}
            description={t("description", { why })}
            action={
              <Button type="button" variant="mint" data-slot="booth-leave" onClick={onLeave}>
                {t("leaveButton")}
              </Button>
            }
          />
        </CardContent>
      </Card>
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
  const t = useTranslations("booth.boothResult");
  const { info } = useRoom();
  const assetUrl = useOverlayUrl();
  const { state, save } = useSave(stripId);
  const saveLabels: Record<SaveState, string> = {
    no: t("saveIdle"),
    busy: t("saveBusy"),
    saved: t("saveDone"),
  };
  if (!doc) return <Cancelled leftNames={leftNames} onLeave={onLeave} />;

  return (
    <main
      data-slot="booth-result"
      className="mx-auto flex w-full max-w-6xl flex-1 2xl:max-w-[1440px] min-[2400px]:max-w-[1680px] flex-col gap-3 px-4 py-3 sm:gap-4 sm:px-6 sm:py-5"
    >
      <RoomBar
        title={<h1 className="font-display text-2xl leading-tight sm:text-4xl">{t("title")}</h1>}
      >
        <RejoinButton />
        <LeaveRoomButton />
      </RoomBar>
      <div className="flex flex-1 flex-col items-center gap-3 lg:flex-row lg:items-start lg:gap-8">
        <Friends />
        <div className="flex min-w-0 justify-center lg:flex-1">
          {/* The strip comes out of a printer slot on top. */}
          <div
            data-slot="strip-reveal"
            className="flex flex-col items-center rounded-2xl border-2 border-border bg-card px-4 pt-4 ledge"
          >
            <div
              aria-hidden="true"
              className="relative z-10 h-4 w-[calc(100%+2rem)] rounded-full border-2 border-foreground bg-foreground shadow-[inset_0_-4px_0_var(--primary)]"
            />
            <div className="-mt-2 overflow-hidden px-2 pb-3">
              <div className="animate-print-slide rounded-md bg-sticker p-2 shadow-xl motion-reduce:animate-none">
                <StripView
                  doc={doc}
                  shotUrls={shotUrls}
                  maskUrls={maskUrls}
                  assetUrl={assetUrl}
                  label={t("stripLabel", {
                    names: info.members.map(({ name }) => name).join(", "),
                  })}
                  className="h-[46dvh] w-auto max-w-full border-0 lg:h-[74dvh]"
                />
              </div>
            </div>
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
          <Button
            type="button"
            size="lg"
            variant="secondary"
            data-slot="save-strip"
            disabled={state !== "no" || !stripId}
            onClick={() => void save()}
          >
            {saveLabels[state]}
          </Button>
          <hr className="my-1 border-t-2 border-border" />
          <AgainControls onLeave={onLeave} />
          <p className="text-center text-sm text-muted-foreground lg:text-left">
            {t("retakeNote")}
          </p>
          <div className="grid grid-cols-2 items-start gap-2 lg:grid-cols-1">
            <Button type="button" variant="ghost" data-slot="booth-leave" onClick={onLeave}>
              {t("leaveButton")}
            </Button>
            <Button asChild variant="ghost">
              <Link href={`/room/${info.id}/gallery`}>{t("galleryLink")}</Link>
            </Button>
          </div>
        </div>
      </div>
    </main>
  );
}
