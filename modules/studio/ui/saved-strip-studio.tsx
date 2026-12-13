"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Download, Images, SlidersHorizontal } from "lucide-react";
import { Button, EmptyState, Loading, toast } from "@/core/ui";
import {
  canvasToPng,
  downloadBlob,
  drawStrip,
  fetchStrip,
  saveStripDoc,
  shotKey,
  type OpenedStrip,
  type StripDoc,
} from "@/modules/strip";
import { overlayUrlIn, ThemeProvider, useFrames } from "@/modules/theme";
import { useStripEditor } from "../state/use-strip-editor";
import { FrameTools } from "./frame-tools";
import { LookTools } from "./look-tools";
import { StripEditor } from "./strip-editor";

type GalleryHref = { galleryHref: string };

function GalleryLink({ galleryHref }: GalleryHref) {
  const t = useTranslations("studio.studio.galleryLink");
  return (
    <Button asChild size="sm" variant="outline">
      <Link href={galleryHref}>
        <Images aria-hidden="true" />
        {t("label")}
      </Link>
    </Button>
  );
}

function Notice({
  title,
  description,
  galleryHref,
  onRetry,
}: GalleryHref & Record<"title" | "description", string> & { onRetry?: () => void }) {
  const t = useTranslations("studio.studio.notice");
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 items-center justify-center px-4 py-12">
      <EmptyState
        headingAs="h1"
        icon={<SlidersHorizontal className="size-6" aria-hidden="true" />}
        title={title}
        description={description}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            {onRetry ? (
              <Button type="button" size="sm" variant="mint" onClick={onRetry}>
                {t("retry")}
              </Button>
            ) : null}
            <GalleryLink galleryHref={galleryHref} />
          </div>
        }
      />
    </main>
  );
}

/** Addresses by `shotKey` instead of shot id. */
function byShotKey(doc: StripDoc, byId: Record<string, string>): Record<string, string> {
  const shots = doc.slots.flatMap(({ layers }) => layers.map(({ shot }) => shot));
  return Object.fromEntries(
    shots.flatMap((shot) => {
      const url = shot?.shotId && byId[shot.shotId];
      return shot && url ? [[shotKey(shot), url]] : [];
    }),
  );
}

function Loaded({ strip, galleryHref }: GalleryHref & { strip: OpenedStrip }) {
  const t = useTranslations("studio.studio.loaded");
  const editor = useStripEditor(strip.doc, (doc) => saveStripDoc(strip.id, doc));
  const [exporting, setExporting] = React.useState(false);
  const { doc } = editor;
  const { frames } = useFrames();
  const assetUrl = (path: string) => strip.assetUrls[path] ?? overlayUrlIn(frames)(path);
  const shotUrls = byShotKey(doc, strip.shotUrls);
  const maskUrls = byShotKey(doc, strip.maskUrls);

  async function download() {
    setExporting(true);
    try {
      const shot = (ref: Parameters<typeof shotKey>[0]) => shotUrls[shotKey(ref)] ?? null;
      const mask = (ref: Parameters<typeof shotKey>[0]) => maskUrls[shotKey(ref)] ?? null;
      const canvas = await drawStrip(
        doc,
        { shot, mask, asset: assetUrl },
        { background: "#ffffff", complete: true },
      );
      downloadBlob(await canvasToPng(canvas), `photobooth-${strip.id.slice(0, 8)}.png`);
    } catch {
      toast({ title: t("exportFailed"), variant: "destructive" });
    }
    setExporting(false);
  }

  return (
    <StripEditor
      editor={editor}
      title={t("title")}
      shotUrls={shotUrls}
      maskUrls={maskUrls}
      assetUrl={assetUrl}
      actions={
        <>
          <GalleryLink galleryHref={galleryHref} />
          <Button
            type="button"
            size="sm"
            data-slot="studio-download"
            disabled={exporting}
            onClick={() => void download()}
          >
            <Download aria-hidden="true" />
            {exporting ? t("exporting") : t("downloadPng")}
          </Button>
        </>
      }
      photoTab={{
        value: "look",
        label: t("photoTab"),
        content: (pickedSlot) => <LookTools editor={editor} slotIndex={pickedSlot} />,
      }}
      tabs={[
        {
          value: "frame",
          label: t("frameTab"),
          content: () => <FrameTools editor={editor} frames={frames} />,
        },
      ]}
    />
  );
}

type State = "loading" | "failed" | "missing" | OpenedStrip;

function Loader({
  stripId,
  galleryHref,
  themed,
  onRetry,
}: GalleryHref & { stripId: string; themed: boolean; onRetry: () => void }) {
  const t = useTranslations("studio.studio.loader");
  const [state, setState] = React.useState<State>("loading");
  React.useEffect(() => {
    const controller = new AbortController();
    fetchStrip(stripId, { signal: controller.signal })
      // Only one's own copy can be changed.
      .then((strip) => setState(strip?.kind === "personal" ? strip : "missing"))
      .catch(() => {
        if (!controller.signal.aborted) setState("failed");
      });
    return () => controller.abort();
  }, [stripId]);

  if (state === "loading") return <Loading label={t("loading")} />;
  if (state === "failed")
    return (
      <Notice
        title={t("failedTitle")}
        description={t("failedDescription")}
        galleryHref={galleryHref}
        onRetry={onRetry}
      />
    );
  if (state === "missing")
    return (
      <Notice
        title={t("missingTitle")}
        description={t("missingDescription")}
        galleryHref={galleryHref}
      />
    );
  const loaded = <Loaded strip={state} galleryHref={galleryHref} />;
  return themed ? <ThemeProvider themeId={state.themeId}>{loaded}</ThemeProvider> : loaded;
}

/**
 * Edits the saved strip named by `?stripId=`. `fallback` shows when there is none. Reads the
 * address, so it needs a Suspense boundary.
 */
export function SavedStripStudio({
  galleryHref,
  fallback,
  themed = false,
}: GalleryHref & {
  fallback?: React.ReactNode;
  /** Outside a room: show the strip in the theme it was shot with. */
  themed?: boolean;
}) {
  const t = useTranslations("studio.studio.savedStripStudio");
  const stripId = useSearchParams().get("stripId");
  const [tries, setTries] = React.useState(0);
  if (stripId)
    return (
      <Loader
        key={`${stripId} ${tries}`}
        stripId={stripId}
        galleryHref={galleryHref}
        themed={themed}
        onRetry={() => setTries((count) => count + 1)}
      />
    );
  return (
    fallback ?? (
      <Notice
        title={t("emptyTitle")}
        description={t("emptyDescription")}
        galleryHref={galleryHref}
      />
    )
  );
}
