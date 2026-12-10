"use client";

import { FlipHorizontal2 } from "lucide-react";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/core/ui";
import { filterOf, LookPicker, wearing } from "@/modules/effects";
import type { StripLayer } from "@/modules/strip";
import type { StripEditor } from "../state/use-strip-editor";

function LayerTools({ editor, layer }: { editor: StripEditor; layer: StripLayer }) {
  const { id, placement } = layer;
  const look = {
    filter: layer.filter?.name ?? null,
    accessories: layer.accessories.map((accessory) => accessory.id),
  };
  return (
    <div data-slot="studio-look" className="flex flex-col gap-3">
      <LookPicker
        look={look}
        onChange={(next) =>
          editor.edit({
            type: "update-layer",
            id,
            change: { filter: filterOf(next.filter), accessories: wearing(next.accessories) },
          })
        }
      />
      {layer.face ? null : (
        <p className="text-sm text-muted-foreground">
          Không tìm thấy mặt trong ảnh này nên accessory sẽ không hiện.
        </p>
      )}
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="self-start"
        onClick={() =>
          editor.edit({
            type: "update-layer",
            id,
            change: { placement: { ...placement, mirrored: !placement.mirrored } },
          })
        }
      >
        <FlipHorizontal2 aria-hidden="true" />
        Lật ảnh
      </Button>
    </div>
  );
}

export type LookToolsProps = {
  editor: StripEditor;
  /** The slot picked on the strip. */
  slotIndex: number | null;
};

/** Filter and accessories of the photos in a slot, after they were taken. */
export function LookTools({ editor, slotIndex }: LookToolsProps) {
  const layers = editor.doc.slots.find(({ index }) => index === slotIndex)?.layers ?? [];
  const taken = layers.filter(({ shot }) => shot?.shotId);
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Filter và accessory</CardTitle>
        <CardDescription>Bấm một slot trên strip để đổi.</CardDescription>
      </CardHeader>
      {taken.length > 0 ? (
        <CardContent className="flex flex-col gap-5">
          {taken.map((layer, index) => (
            <section key={layer.id} className="flex flex-col gap-2">
              {taken.length > 1 ? <h3 className="text-sm font-medium">Người {index + 1}</h3> : null}
              <LayerTools editor={editor} layer={layer} />
            </section>
          ))}
        </CardContent>
      ) : null}
    </Card>
  );
}
