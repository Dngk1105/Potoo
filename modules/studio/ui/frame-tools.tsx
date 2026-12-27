"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/core/ui";
import { FrameThumbnail, type Frame } from "@/modules/theme";
import type { StripEditor } from "../state/use-strip-editor";

/** Put a finished strip into another frame with as many slots. */
export function FrameTools({
  editor,
  frames,
}: {
  editor: StripEditor;
  frames: readonly Frame[] | null;
}) {
  const t = useTranslations("studio.studio.frameTools");
  const slotCount = editor.doc.frame.slots.length;
  const choices =
    frames?.filter(({ canChoose, manifest }) => canChoose && manifest.slots.length === slotCount) ??
    [];
  if (!choices.length) return <p className="text-sm text-muted-foreground">{t("noChoices")}</p>;
  return (
    <div className="grid grid-cols-3 gap-2">
      {choices.map(({ id, name, manifest, overlayUrl }) => (
        <Button
          key={id}
          type="button"
          variant="outline"
          data-slot="studio-frame-option"
          className="h-auto flex-col gap-1.5 rounded-2xl p-2 whitespace-normal"
          onClick={() => editor.edit({ type: "set-frame", frame: manifest })}
        >
          <FrameThumbnail manifest={manifest} overlayUrl={overlayUrl} className="size-auto h-24" />
          <span className="text-xs">{name}</span>
        </Button>
      ))}
    </div>
  );
}
