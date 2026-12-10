"use client";

import Image from "next/image";
import { Minus, Plus, RotateCcw, RotateCw, Trash2, Type } from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
} from "@/core/ui";
import { useTheme } from "@/modules/theme";
import type { StripDecor } from "@/modules/strip";
import {
  FONTS,
  MAX_TEXT_LENGTH,
  newSticker,
  newText,
  resized,
  STICKERS,
  TEXT_COLORS,
} from "../logic/catalog";
import type { StripEditor } from "../state/use-strip-editor";

type TextDecor = Extract<StripDecor, { kind: "text" }>;

function TextTools({ editor, item }: { editor: StripEditor; item: TextDecor }) {
  const change = (next: Partial<Pick<TextDecor, "value" | "font" | "color">>) =>
    editor.edit({ type: "update-decor", id: item.id, change: next });
  return (
    <>
      <Input
        aria-label="Nội dung chữ"
        maxLength={MAX_TEXT_LENGTH}
        value={item.value}
        onChange={(event) => change({ value: event.target.value })}
      />
      <div role="group" aria-label="Kiểu chữ" className="flex flex-wrap gap-2">
        {FONTS.map(({ label, value }) => (
          <Button
            key={value}
            type="button"
            size="sm"
            variant={item.font === value ? "default" : "outline"}
            aria-pressed={item.font === value}
            style={{ fontFamily: value }}
            onClick={() => change({ font: value })}
          >
            {label}
          </Button>
        ))}
      </div>
      <div role="group" aria-label="Màu chữ" className="flex flex-wrap gap-2">
        {TEXT_COLORS.map(({ label, value }) => (
          <Button
            key={value}
            type="button"
            size="sm"
            variant={item.color === value ? "default" : "outline"}
            aria-pressed={item.color === value}
            onClick={() => change({ color: value })}
          >
            <span
              aria-hidden="true"
              className="size-4 rounded-full border border-border"
              style={{ backgroundColor: value }}
            />
            {label}
          </Button>
        ))}
      </div>
    </>
  );
}

function SelectedTools({ editor, item }: { editor: StripEditor; item: StripDecor }) {
  const { id } = item;
  const resize = (factor: number) =>
    editor.edit({ type: "update-decor", id, change: resized(item, factor) });
  const turn = (degrees: number) =>
    editor.edit({ type: "update-decor", id, change: { rotation: item.rotation + degrees } });
  return (
    <div data-slot="studio-selected" className="flex flex-col gap-3 border-t border-border pt-4">
      {item.kind === "text" ? <TextTools editor={editor} item={item} /> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" aria-label="Nhỏ hơn" onClick={() => resize(0.85)}>
          <Minus aria-hidden="true" />
        </Button>
        <Button type="button" variant="outline" aria-label="To hơn" onClick={() => resize(1.15)}>
          <Plus aria-hidden="true" />
        </Button>
        <Button type="button" variant="outline" aria-label="Xoay trái" onClick={() => turn(-15)}>
          <RotateCcw aria-hidden="true" />
        </Button>
        <Button type="button" variant="outline" aria-label="Xoay phải" onClick={() => turn(15)}>
          <RotateCw aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => editor.edit({ type: "remove-decor", id })}
        >
          <Trash2 aria-hidden="true" />
          Xoá
        </Button>
      </div>
    </div>
  );
}

export type DecorToolsProps = {
  editor: StripEditor;
  selected: StripDecor | null;
  onSelect: (id: string) => void;
};

/** Put text and stickers on the strip, change the selected one. */
export function DecorTools({ editor, selected, onSelect }: DecorToolsProps) {
  const { theme } = useTheme();
  const ofTheme = theme?.manifest.stickers.map((asset) => ({ label: theme.name, asset })) ?? [];
  function add(item: StripDecor) {
    editor.edit({ type: "add-decor", item });
    onSelect(item.id);
  }
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Chữ và sticker</CardTitle>
        <CardDescription>Bấm để thêm, kéo trên strip để dời chỗ.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            data-slot="studio-add-text"
            onClick={() => add(newText(editor.doc))}
          >
            <Type aria-hidden="true" />
            Thêm chữ
          </Button>
          {[...ofTheme, ...STICKERS].map(({ label, asset }) => (
            <Button
              key={asset}
              type="button"
              variant="secondary"
              aria-label={`Thêm sticker ${label}`}
              onClick={() => add(newSticker(editor.doc, asset))}
            >
              <Image unoptimized src={asset} alt="" width={24} height={24} />
            </Button>
          ))}
        </div>
        {selected ? <SelectedTools editor={editor} item={selected} /> : null}
      </CardContent>
    </Card>
  );
}
