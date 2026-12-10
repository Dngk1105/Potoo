"use client";

import * as React from "react";
import { Undo2 } from "lucide-react";
import { Badge, Button } from "@/core/ui";
import { StripView, type StripViewProps } from "@/modules/strip";
import type { SaveStatus } from "../logic/autosave";
import type { StripEditor as Editor } from "../state/use-strip-editor";
import { DecorTools } from "./decor-tools";

const STATUS_LABELS: Record<SaveStatus, string> = {
  saved: "Đã lưu",
  waiting: "Đang lưu…",
  saving: "Đang lưu…",
  failed: "Chưa lưu được",
};

export type StripEditorProps = {
  editor: Editor;
  title: string;
  /** Links and buttons beside the title. */
  actions: React.ReactNode;
  /** More tools, below text and stickers. */
  tools?: (pickedSlot: number | null) => React.ReactNode;
} & Pick<StripViewProps, "shotUrls" | "maskUrls" | "assetUrl" | "slotLabel">;

/** The strip on one side, the tools on the other. Where the strip comes from is the caller's. */
export function StripEditor({ editor, title, actions, tools, ...view }: StripEditorProps) {
  const { doc, status, edit, undo, retrySave } = editor;
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [pickedSlot, setPickedSlot] = React.useState<number | null>(null);
  const selected = doc.decor.find(({ id }) => id === selectedId) ?? null;

  function pickSlot(index: number) {
    setSelectedId(null);
    // With the whole group in each slot there is nothing to swap.
    if (pickedSlot === null || doc.mode === "shared") {
      setPickedSlot(index);
      return;
    }
    setPickedSlot(null);
    if (pickedSlot !== index) edit({ type: "swap-slots", a: pickedSlot, b: index });
  }

  return (
    <main
      data-slot="studio-page"
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 py-5 sm:px-6"
    >
      <header className="flex flex-wrap items-center gap-2 border-b border-border pb-4">
        <h1 className="mr-auto font-display text-2xl font-bold tracking-tight">{title}</h1>
        <Badge
          variant={status === "failed" ? "destructive" : "secondary"}
          data-slot="studio-save-status"
        >
          {STATUS_LABELS[status]}
        </Badge>
        {status === "failed" ? (
          <Button type="button" size="sm" onClick={retrySave}>
            Thử lại
          </Button>
        ) : null}
        <Button type="button" size="sm" variant="outline" disabled={!undo} onClick={() => undo?.()}>
          <Undo2 aria-hidden="true" />
          Hoàn tác
        </Button>
        {actions}
      </header>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <figure className="flex flex-col items-center gap-2">
          <StripView
            doc={doc}
            {...view}
            selectedSlot={pickedSlot}
            onSlotClick={pickSlot}
            decor={{
              selected: selected?.id,
              onSelect: (id) => {
                setSelectedId(id);
                setPickedSlot(null);
              },
              onMove: (id, x, y) => edit({ type: "update-decor", id, change: { x, y } }),
            }}
            className="h-[60dvh] w-auto max-w-full"
          />
          {doc.mode === "per-person" ? (
            <figcaption className="text-sm text-muted-foreground">
              Bấm hai slot để đổi chỗ.
            </figcaption>
          ) : null}
        </figure>
        <div className="flex flex-col gap-5">
          <DecorTools editor={editor} selected={selected} onSelect={setSelectedId} />
          {tools?.(pickedSlot)}
        </div>
      </div>
    </main>
  );
}
