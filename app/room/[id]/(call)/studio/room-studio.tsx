"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button, EmptyState } from "@/core/ui";
import { draftSlotTone, useDraft, useDraftSlotLabel } from "@/modules/lobby";
import { RoomHeader, useRoom } from "@/modules/room";
import { DraftStudio, SavedStripStudio } from "@/modules/studio";

function RoomDraft() {
  const t = useTranslations("shell.roomStudio");
  const { info, isHost } = useRoom();
  const slotLabel = useDraftSlotLabel(info.members);
  const draft = useDraft();
  const back = (
    <Button asChild size="sm" variant="outline">
      <Link href={`/room/${info.id}/lobby`}>{t("backToLobby")}</Link>
    </Button>
  );
  if (!isHost || !draft.frame || !draft.doc)
    return (
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-5 sm:px-6">
        <EmptyState
          headingAs="h1"
          title={t("title")}
          description={isHost ? t("hostHint") : t("guestHint")}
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
      slotLabel={slotLabel}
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
