"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Download, Images, SlidersHorizontal } from "lucide-react";
import { Button, EmptyState, toast } from "@/core/ui";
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
import { overlayUrlIn, useFrames } from "@/modules/theme";
import { useStripEditor } from "../state/use-strip-editor";
import { FrameTools } from "./frame-tools";
import { LookTools } from "./look-tools";
import { StripEditor } from "./strip-editor";

type GalleryHref = { galleryHref: string };

function GalleryLink({ galleryHref }: GalleryHref) {
  return (
    <Button asChild size="sm" variant="outline">
      <Link href={galleryHref}>
        <Images aria-hidden="true" />
        Gallery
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
              <Button type="button" size="sm" onClick={onRetry}>
                Thử lại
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
      toast({ title: "Chưa tải đủ ảnh của strip. Thử lại sau ít giây.", variant: "destructive" });
    }
    setExporting(false);
  }

  return (
    <StripEditor
      editor={editor}
      title="Chỉnh strip"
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
            {exporting ? "Đang xuất…" : "Tải PNG"}
          </Button>
        </>
      }
      photoTab={{
        value: "look",
        label: "Ảnh",
        content: (pickedSlot) => <LookTools editor={editor} slotIndex={pickedSlot} />,
      }}
      tabs={[
        {
          value: "frame",
          label: "Frame",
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
  onRetry,
}: GalleryHref & { stripId: string; onRetry: () => void }) {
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

  if (state === "loading") return <p className="p-6 text-muted-foreground">Đang mở strip…</p>;
  if (state === "failed")
    return (
      <Notice
        title="Chưa mở được strip"
        description="Kiểm tra mạng rồi thử lại."
        galleryHref={galleryHref}
        onRetry={onRetry}
      />
    );
  if (state === "missing")
    return (
      <Notice
        title="Không tìm thấy strip"
        description="Strip này chưa được lưu hoặc không phải của bạn."
        galleryHref={galleryHref}
      />
    );
  return <Loaded strip={state} galleryHref={galleryHref} />;
}

/**
 * Edits the saved strip named by `?stripId=`. `fallback` shows when there is none. Reads the
 * address, so it needs a Suspense boundary.
 */
export function SavedStripStudio({
  galleryHref,
  fallback,
}: GalleryHref & { fallback?: React.ReactNode }) {
  const stripId = useSearchParams().get("stripId");
  const [tries, setTries] = React.useState(0);
  if (stripId)
    return (
      <Loader
        key={`${stripId} ${tries}`}
        stripId={stripId}
        galleryHref={galleryHref}
        onRetry={() => setTries((count) => count + 1)}
      />
    );
  return (
    fallback ?? (
      <Notice
        title="Chọn một strip để chỉnh"
        description="Mở gallery, bấm Chỉnh ở strip bạn muốn."
        galleryHref={galleryHref}
      />
    )
  );
}
