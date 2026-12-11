"use client";

import { useTranslations } from "next-intl";
import { FlipHorizontal2 } from "lucide-react";
import { Button } from "@/core/ui";
import { filterOf, LookPicker, wearing } from "@/modules/effects";
import type { StripLayer } from "@/modules/strip";
import type { StripEditor } from "../state/use-strip-editor";

function LayerTools({ editor, layer }: { editor: StripEditor; layer: StripLayer }) {
  const t = useTranslations("studio.studio.layerTools");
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
      {layer.face ? null : <p className="text-sm text-muted-foreground">{t("noFace")}</p>}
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
        {t("flip")}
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
  const t = useTranslations("studio.studio.lookTools");
  const layers = editor.doc.slots.find(({ index }) => index === slotIndex)?.layers ?? [];
  const taken = layers.filter(({ shot }) => shot?.shotId);
  if (taken.length === 0) return <p className="text-sm text-muted-foreground">{t("pickPhoto")}</p>;
  return (
    <div className="flex flex-col gap-5">
      {taken.map((layer, index) => (
        <section key={layer.id} className="flex flex-col gap-2">
          {taken.length > 1 ? (
            <h2 className="text-sm font-medium">{t("person", { n: index + 1 })}</h2>
          ) : null}
          <LayerTools editor={editor} layer={layer} />
        </section>
      ))}
    </div>
  );
}
