"use client";

import Link from "next/link";
import { Button, EmptyState } from "@/core/ui";
import { draftSlotLabel, draftSlotTone, useDraft } from "@/modules/lobby";
import { RoomHeader, useRoom } from "@/modules/room";
import { DraftStudio, SavedStripStudio } from "@/modules/studio";

function RoomDraft() {
  const { info, isHost } = useRoom();
  const draft = useDraft();
  const back = (
    <Button asChild size="sm" variant="outline">
      <Link href={`/room/${info.id}/lobby`}>Về lobby</Link>
    </Button>
  );
  if (!isHost || !draft.frame || !draft.doc)
    return (
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-5 sm:px-6">
        <EmptyState
          headingAs="h1"
          title="Studio"
          description={
            isHost
              ? "Chọn frame hợp với số người ở lobby trước đã."
              : "Chỉ host trang trí được strip sắp chụp. Muốn chỉnh strip đã chụp, mở gallery rồi bấm Chỉnh."
          }
          action={back}
        />
      </main>
    );
  const people = info.members.map(({ userId }) => userId).join();
  return (
    <DraftStudio
      key={`${draft.frame.id} ${info.mode} ${people}`}
      doc={draft.doc}
      save={draft.put}
      assetUrl={draft.assetUrl}
      slotLabel={draftSlotLabel(info.members)}
      slotTone={draftSlotTone(info.members)}
      actions={back}
    />
  );
}

/** A saved strip when the address names one, otherwise the strip about to be taken. */
export function RoomStudio() {
  const { info } = useRoom();
  return (
    <>
      <div className="mx-auto w-full max-w-6xl px-4 pt-3 sm:px-6 sm:pt-5">
        <RoomHeader place="studio" />
      </div>
      <SavedStripStudio galleryHref={`/room/${info.id}/gallery`} fallback={<RoomDraft />} />
    </>
  );
}
