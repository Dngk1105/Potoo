"use client";

import * as React from "react";
import Link from "next/link";
import { Button, EmptyState, toast } from "@/core/ui";
import { useRoom } from "@/modules/room";
import { useOverlayUrl } from "@/modules/theme";
import { saveStrip, StripView, type StripDoc } from "@/modules/strip";
import { AgainControls } from "./again-controls";

const SAVE_LABELS = { no: "Lưu strip", busy: "Đang lưu…", saved: "Đã lưu" } as const;

function SaveButton({ stripId }: { stripId: string | null }) {
  const [state, setState] = React.useState<keyof typeof SAVE_LABELS>("no");

  async function save() {
    if (!stripId) return;
    setState("busy");
    const ok = await saveStrip(stripId).then(
      () => true,
      () => false,
    );
    setState(ok ? "saved" : "no");
    if (ok) toast({ title: "Đã lưu vào gallery của bạn" });
    else toast({ title: "Chưa lưu được. Thử lại sau ít giây.", variant: "destructive" });
  }

  return (
    <Button
      type="button"
      size="lg"
      data-slot="save-strip"
      disabled={state !== "no" || !stripId}
      onClick={() => void save()}
    >
      {SAVE_LABELS[state]}
    </Button>
  );
}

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
  if (!doc) return <Cancelled leftNames={leftNames} onLeave={onLeave} />;

  return (
    <main
      data-slot="booth-result"
      className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center gap-4 px-4 py-5 sm:px-6"
    >
      <h1 className="font-display text-2xl sm:text-4xl">Strip của cả nhóm đây!</h1>
      <div className="animate-print rounded-md bg-sticker p-2 shadow-xl motion-reduce:animate-none">
        <StripView
          doc={doc}
          shotUrls={shotUrls}
          maskUrls={maskUrls}
          assetUrl={assetUrl}
          className="h-[56dvh] w-auto max-w-full border-0"
        />
      </div>
      <div className="flex w-full max-w-md flex-col gap-2">
        <div className="grid grid-cols-2 gap-2">
          <SaveButton stripId={stripId} />
          <AgainControls onLeave={onLeave} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" data-slot="booth-leave" onClick={onLeave}>
            Về lobby
          </Button>
          <Button asChild variant="ghost">
            <Link href={`/room/${info.id}/gallery`}>Gallery của room</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
