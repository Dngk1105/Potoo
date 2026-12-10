"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, Download, Images, Lock, Pencil, Save } from "lucide-react";
import { Badge, Button, Card, CardContent, CardFooter, EmptyState, useToast } from "@/core/ui";
import { canvasToPng, downloadBlob, drawStrip } from "@/modules/strip";
import { fetchStrips, saveStrip, timeLeft, type GalleryStrip } from "./strip-api";
import { sourceOf, StripThumbnail } from "./strip-thumbnail";

function StripCard({
  strip,
  roomId,
  onSaved,
}: {
  strip: GalleryStrip;
  roomId?: string;
  onSaved: (id: string) => void;
}) {
  const { toast } = useToast();
  const router = useRouter();
  const [busy, setBusy] = React.useState<"save" | "edit" | "png" | null>(null);
  // Only the unsaved strips of an ended room carry a deadline.
  const left = strip.saved ? null : timeLeft(strip.expiresAt);

  const save = async () => {
    setBusy("save");
    try {
      await saveStrip(strip.id);
      onSaved(strip.id);
      toast({ title: "Đã lưu strip", description: "Xem lại ở Thư viện ảnh của bạn." });
    } catch {
      toast({ title: "Chưa lưu được", description: "Thử lại sau ít phút." });
    } finally {
      setBusy(null);
    }
  };

  /** Edits happen on one's own copy, so a strip that is not saved yet gets saved first. */
  const edit = async () => {
    setBusy("edit");
    try {
      const id = await saveStrip(strip.id);
      onSaved(strip.id);
      const base = roomId ? `/room/${roomId}` : "";
      router.push(`${base}/studio?stripId=${id}`);
    } catch {
      toast({ title: "Chưa mở được studio", description: "Thử lại sau ít phút." });
    } finally {
      setBusy(null);
    }
  };

  const download = async () => {
    setBusy("png");
    try {
      // The list only loads thumbnails; the PNG needs the full-size shots.
      const [full] = await fetchStrips({ roomId, stripId: strip.id, full: true });
      if (!full?.doc) throw new Error("Strip is not available");
      const canvas = await drawStrip(full.doc, sourceOf(full), { background: "#ffffff" });
      downloadBlob(await canvasToPng(canvas), `photobooth-${strip.id.slice(0, 8)}.png`);
    } catch {
      toast({ title: "Chưa tải được ảnh", description: "Thử lại sau ít phút." });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card data-slot="gallery-strip-card" data-strip-id={strip.id} className="flex flex-col">
      <CardContent className="flex flex-1 flex-col items-center justify-center gap-3 pt-4">
        {strip.mine ? (
          <StripThumbnail strip={strip} />
        ) : (
          <div className="flex aspect-3/5 w-full flex-col items-center justify-center gap-2 rounded-md border border-dashed text-sm text-muted-foreground">
            <Lock className="size-5" aria-hidden="true" />
            <span>Không có mặt bạn trong strip này</span>
          </div>
        )}
        <div className="flex flex-wrap justify-center gap-1.5">
          {strip.saved ? <Badge variant="secondary">Đã lưu</Badge> : null}
          {left ? <Badge variant="outline">Sắp mất, {left}</Badge> : null}
        </div>
      </CardContent>
      {strip.mine ? (
        <CardFooter className="flex flex-wrap gap-2 pt-0">
          {!strip.saved ? (
            <Button
              type="button"
              size="sm"
              className="flex-1"
              disabled={busy !== null}
              onClick={save}
              data-slot="gallery-save-button"
            >
              <Save className="size-4" aria-hidden="true" />
              <span>Lưu</span>
            </Button>
          ) : null}
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="flex-1"
            disabled={busy !== null}
            onClick={edit}
            data-slot="gallery-edit-button"
          >
            <Pencil className="size-4" aria-hidden="true" />
            <span>Chỉnh</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="flex-1"
            disabled={busy !== null}
            onClick={download}
            data-slot="gallery-download-button"
          >
            <Download className="size-4" aria-hidden="true" />
            <span>Tải PNG</span>
          </Button>
        </CardFooter>
      ) : null}
    </Card>
  );
}

type State =
  { status: "loading" } | { status: "error" } | { status: "ready"; strips: GalleryStrip[] };

function useStrips(roomId?: string) {
  const [state, setState] = React.useState<State>({ status: "loading" });
  React.useEffect(() => {
    const controller = new AbortController();
    fetchStrips({ roomId }, controller.signal)
      .then((strips) => setState({ status: "ready", strips }))
      .catch((error: unknown) => {
        if ((error as Error).name !== "AbortError") setState({ status: "error" });
      });
    return () => controller.abort();
  }, [roomId]);
  const markSaved = React.useCallback((id: string) => {
    setState((prev) =>
      prev.status === "ready"
        ? {
            status: "ready",
            strips: prev.strips.map((s) => (s.id === id ? { ...s, saved: true } : s)),
          }
        : prev,
    );
  }, []);
  return { state, markSaved };
}

function Grid({ roomId, empty }: { roomId?: string; empty: React.ReactNode }) {
  const { state, markSaved } = useStrips(roomId);
  if (state.status === "loading")
    return <p className="text-sm text-muted-foreground">Đang tải strip...</p>;
  if (state.status === "error")
    return (
      <EmptyState title="Không tải được strip" description="Kiểm tra mạng rồi tải lại trang." />
    );
  if (state.strips.length === 0) return empty;
  return (
    <section
      aria-label="Danh sách strip"
      data-slot="gallery-grid"
      className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
    >
      {state.strips.map((strip) => (
        <StripCard key={strip.id} strip={strip} roomId={roomId} onSaved={markSaved} />
      ))}
    </section>
  );
}

/** Gallery of one room. `app/room/[id]/(call)/gallery/page.tsx` mounts it with the room id. */
export function RoomGallery({ roomId }: { roomId: string }) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 py-5 sm:px-6">
      <h1 className="font-display text-2xl font-bold tracking-tight">Gallery của room</h1>
      <Grid
        roomId={roomId}
        empty={
          <EmptyState
            icon={<Images className="size-6" aria-hidden="true" />}
            title="Chưa có strip nào"
            description="Chụp xong một session, strip sẽ hiện ở đây."
          />
        }
      />
    </main>
  );
}

/** The signed-in user's saved strips. */
export function PersonalGallery() {
  return (
    <main
      data-slot="gallery-page"
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10"
    >
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
        <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">
          Thư viện ảnh
        </h1>
        <Button asChild>
          <Link href="/room/new">
            <Camera className="size-4" aria-hidden="true" />
            <span>Chụp phiên mới</span>
          </Link>
        </Button>
      </header>
      <Grid
        empty={
          <EmptyState
            icon={<Images className="size-6" aria-hidden="true" />}
            title="Chưa có strip nào được lưu"
            description="Chụp xong, bấm Lưu ở gallery của room để strip nằm ở đây."
          />
        }
      />
    </main>
  );
}
