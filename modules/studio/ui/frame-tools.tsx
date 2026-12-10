"use client";

import { Button, Card, CardContent, CardHeader, CardTitle } from "@/core/ui";
import { FrameThumbnail, useFrames } from "@/modules/theme";
import type { StripEditor } from "../state/use-strip-editor";

/** Put a finished strip into another frame with as many slots. */
export function FrameTools({ editor }: { editor: StripEditor }) {
  const { frames } = useFrames();
  const slotCount = editor.doc.frame.slots.length;
  const choices = frames?.filter(({ manifest }) => manifest.slots.length === slotCount) ?? [];
  if (!choices.length) return null;
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Frame</CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-3 gap-2">
        {choices.map(({ id, name, manifest }) => (
          <Button
            key={id}
            type="button"
            variant="outline"
            data-slot="studio-frame-option"
            className="h-auto flex-col gap-1.5 p-2"
            onClick={() => editor.edit({ type: "set-frame", frame: manifest })}
          >
            <FrameThumbnail manifest={manifest} className="size-auto h-24" />
            <span className="text-xs">{name}</span>
          </Button>
        ))}
      </CardContent>
    </Card>
  );
}
