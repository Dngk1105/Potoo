"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { ArrowLeftRight, Undo2 } from "lucide-react";
import { Badge, Button, staggerIn, Tabs, TabsContent, TabsList, TabsTrigger } from "@/core/ui";
import { StripView, type StripViewProps } from "@/modules/strip";
import type { SaveStatus } from "../logic/autosave";
import type { StripEditor as Editor } from "../state/use-strip-editor";
import { DecorTools } from "./decor-tools";

export type StudioTab = {
  value: string;
  label: string;
  content: (pickedSlot: number | null) => React.ReactNode;
};

export type StripEditorProps = {
  editor: Editor;
  title: string;
  /** Links and buttons beside the title. */
  actions: React.ReactNode;
  /** Tools for the photo that is picked. */
  photoTab?: StudioTab;
  /** More tools. */
  tabs?: readonly StudioTab[];
} & Pick<StripViewProps, "shotUrls" | "maskUrls" | "assetUrl" | "slotLabel" | "slotTone">;

const DECOR_TAB = "decor";

/** What tapping a photo does. */
function usePickedSlot(editor: Editor, onPick: () => void) {
  const [picked, setPicked] = React.useState<number | null>(null);
  const [swapping, setSwapping] = React.useState(false);
  return {
    picked,
    swapping,
    startSwap: () => setSwapping(true),
    clear() {
      setPicked(null);
      setSwapping(false);
    },
    drop(a: number, b: number) {
      editor.edit({ type: "swap-slots", a, b });
      setSwapping(false);
      setPicked(b);
      onPick();
    },
    tap(index: number) {
      if (swapping && picked !== null && picked !== index)
        editor.edit({ type: "swap-slots", a: picked, b: index });
      setSwapping(false);
      setPicked(index);
      onPick();
    },
  };
}

type SwapHintProps = {
  slot: ReturnType<typeof usePickedSlot>;
  canSwap: boolean;
  /** Not before the photos are taken. */
  hasPhotos: boolean;
};

function SwapHint({ slot, canSwap, hasPhotos }: SwapHintProps) {
  const t = useTranslations("studio.studio.swapHint");
  if (slot.picked === null && !hasPhotos && !canSwap) return null;
  if (slot.picked === null)
    return (
      <p className="text-sm text-muted-foreground">
        {hasPhotos ? t("tapPhotoToEdit") : t("tapSlotToSwap")}
      </p>
    );
  if (slot.swapping)
    return (
      <p role="status" className="text-sm font-medium">
        {hasPhotos ? t("tapPhotoToSwap") : t("tapSlotToSwapWith")}
      </p>
    );
  if (!canSwap) return null;
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      data-slot="studio-swap"
      onClick={slot.startSwap}
    >
      <ArrowLeftRight aria-hidden="true" />
      {hasPhotos ? t("swapWithPhoto") : t("swapWithSlot")}
    </Button>
  );
}

/** The strip on one side, the tools on the other. Where the strip comes from is the caller's. */
export function StripEditor({
  editor,
  title,
  actions,
  photoTab,
  tabs = [],
  ...view
}: StripEditorProps) {
  const t = useTranslations("studio.studio.stripEditor");
  const statusLabel: Record<SaveStatus, string> = {
    saved: t("statusSaved"),
    waiting: t("statusWaiting"),
    saving: t("statusSaving"),
    failed: t("statusFailed"),
  };
  const { doc, status, edit, undo, retrySave } = editor;
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [tab, setTab] = React.useState(DECOR_TAB);
  const slot = usePickedSlot(editor, () => {
    setSelectedId(null);
    if (photoTab) setTab(photoTab.value);
  });
  const selected = doc.decor.find(({ id }) => id === selectedId) ?? null;
  const all: readonly StudioTab[] = [
    ...(photoTab ? [photoTab] : []),
    {
      value: DECOR_TAB,
      label: t("decorTab"),
      content: () => <DecorTools editor={editor} selected={selected} onSelect={setSelectedId} />,
    },
    ...tabs,
  ];

  return (
    <main
      data-slot="studio-page"
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-3 px-4 pt-4 pb-28 sm:gap-5 sm:px-6 sm:pb-4"
    >
      <header className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        <h1 className="mr-auto font-display text-xl sm:text-2xl">{title}</h1>
        <Badge
          variant={status === "failed" ? "destructive" : "secondary"}
          data-slot="studio-save-status"
        >
          {statusLabel[status]}
        </Badge>
        {status === "failed" ? (
          <Button type="button" size="sm" variant="mint" onClick={retrySave}>
            {t("retry")}
          </Button>
        ) : null}
        <Button type="button" size="sm" variant="ghost" disabled={!undo} onClick={() => undo?.()}>
          <Undo2 aria-hidden="true" />
          {t("undo")}
        </Button>
        {actions}
      </header>

      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2 lg:gap-6">
        {/* On a phone it stays in view while the tools below it scroll. */}
        <figure className="sticky top-0 z-10 -mx-4 flex flex-col items-center gap-2 bg-background px-4 py-2 in-[:has([data-slot=app-shell-header])]:top-16 sm:mx-0">
          <StripView
            doc={doc}
            {...view}
            selectedSlot={slot.picked}
            onSlotClick={slot.tap}
            onSlotSwap={doc.mode !== "shared" && doc.slots.length > 1 ? slot.drop : undefined}
            decor={{
              selected: selected?.id,
              onSelect: (id) => {
                setSelectedId(id);
                slot.clear();
                setTab(DECOR_TAB);
              },
              onMove: (id, x, y) => edit({ type: "update-decor", id, change: { x, y } }),
              onRemove: (id) => edit({ type: "remove-decor", id }),
            }}
            className="h-[38dvh] w-auto max-w-full lg:h-[66dvh]"
          />
          <figcaption className="flex min-h-11 items-center sm:min-h-9">
            <SwapHint
              hasPhotos={photoTab !== undefined}
              slot={slot}
              canSwap={doc.mode !== "shared" && doc.slots.length > 1}
            />
          </figcaption>
        </figure>
        <Tabs
          value={tab}
          onValueChange={(next) => {
            setTab(next);
            // The new panel mounts on the next frame; its items then come in one by one.
            requestAnimationFrame(() =>
              staggerIn(
                document.querySelector('[data-slot="tabs-content"][data-state="active"]'),
                ":scope > * > *",
              ),
            );
          }}
          className="min-w-0"
        >
          {all.length > 1 ? (
            <TabsList aria-label={t("tabsLabel")} className="w-full">
              {all.map(({ value, label }) => (
                <TabsTrigger key={value} value={value} className="flex-1">
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
          ) : null}
          {all.map(({ value, content }) => (
            <TabsContent key={value} value={value} className="pt-3">
              {content(slot.picked)}
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </main>
  );
}
