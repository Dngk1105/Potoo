"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, Download, Images, Lock, Pencil, Save } from "lucide-react";
import { Badge, Button, Card, CardContent, CardFooter, EmptyState, useToast } from "@/core/ui";
import {
  canvasToPng,
  downloadBlob,
  drawStrip,
  fetchStrip,
  fetchStrips,
  saveStrip,
  type ListedStrip,
} from "@/modules/strip";
import { RoomHeader } from "@/modules/room";
import { sourceOf, StripThumbnail } from "./strip-thumbnail";
import { timeLeft } from "./time-left";

function StripCard({
  strip,
  roomId,
  onSaved,
}: {
  strip: ListedStrip;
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
      const full = await fetchStrip(strip.id, { roomId });
      if (!full) throw new Error("Strip is not available");
      const canvas = await drawStrip(full.doc, sourceOf(full), {
        background: "#ffffff",
        complete: true,
      });
      downloadBlob(await canvasToPng(canvas), `photobooth-${strip.id.slice(0, 8)}.png`);
    } catch {
      toast({ title: "Chưa tải được ảnh", description: "Thử lại sau ít phút." });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card data-slot="gallery-strip-card" data-strip-id={strip.id} className="flex flex-col">
      <CardContent className="flex flex-1 flex-col items-center justify-center gap-3 p-3">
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
        <CardFooter className="flex gap-1.5 px-3 pb-3">
          {!strip.saved ? (
            <Button
              type="button"
              size="sm"
              className="flex-1 px-2"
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
            className="flex-1 px-2"
            disabled={busy !== null}
            onClick={edit}
            data-slot="gallery-edit-button"
          >
            <Pencil className="size-4" aria-hidden="true" />
            <span className="sr-only">Chỉnh</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="flex-1 px-2"
            disabled={busy !== null}
            onClick={download}
            data-slot="gallery-download-button"
          >
            <Download className="size-4" aria-hidden="true" />
            <span className="sr-only">Tải PNG</span>
          </Button>
        </CardFooter>
      ) : null}
    </Card>
  );
}

type State =
  { status: "loading" } | { status: "error" } | { status: "ready"; strips: ListedStrip[] };

function useStrips(roomId?: string) {
  const [state, setState] = React.useState<State>({ status: "loading" });
  const [tries, setTries] = React.useState(0);
  React.useEffect(() => {
    const controller = new AbortController();
    fetchStrips(roomId, controller.signal)
      .then((strips) => setState({ status: "ready", strips }))
      .catch((error: unknown) => {
        if ((error as Error).name !== "AbortError") setState({ status: "error" });
      });
    return () => controller.abort();
  }, [roomId, tries]);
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
  const retry = () => {
    setState({ status: "loading" });
    setTries((count) => count + 1);
  };
  return { state, markSaved, retry };
}

function StripCards({
  label,
  strips,
  roomId,
  onSaved,
}: {
  label: string;
  strips: readonly ListedStrip[];
  roomId?: string;
  onSaved: (id: string) => void;
}) {
  return (
    <section
      aria-label={label}
      data-slot="gallery-grid"
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4"
    >
      {strips.map((strip) => (
        <StripCard key={strip.id} strip={strip} roomId={roomId} onSaved={onSaved} />
      ))}
    </section>
  );
}

/** The caller's strips. Those not saved yet come first: they go away some time. */
function OwnStrips({
  strips,
  onSaved,
}: {
  strips: readonly ListedStrip[];
  onSaved: (id: string) => void;
}) {
  const unsaved = strips.filter(({ saved }) => !saved);
  const saved = strips.filter((strip) => strip.saved);
  if (unsaved.length === 0)
    return <StripCards label="Strip đã lưu" strips={saved} onSaved={onSaved} />;
  return (
    <>
      <div data-slot="gallery-unsaved" className="flex flex-col gap-3">
        <div>
          <h2 className="font-display text-xl">Chưa lưu</h2>
          <p className="text-sm text-muted-foreground">
            Room kết thúc quá 24 giờ thì strip chưa lưu bị xoá.
          </p>
        </div>
        <StripCards label="Strip chưa lưu" strips={unsaved} onSaved={onSaved} />
      </div>
      {saved.length > 0 ? (
        <div className="flex flex-col gap-3">
          <h2 className="font-display text-xl">Đã lưu</h2>
          <StripCards label="Strip đã lưu" strips={saved} onSaved={onSaved} />
        </div>
      ) : null}
    </>
  );
}

function Grid({ roomId, empty }: { roomId?: string; empty: React.ReactNode }) {
  const { state, markSaved, retry } = useStrips(roomId);
  if (state.status === "loading")
    return <p className="text-sm text-muted-foreground">Đang tải strip...</p>;
  if (state.status === "error")
    return (
      <EmptyState
        title="Không tải được strip"
        description="Kiểm tra mạng rồi thử lại."
        action={
          <Button type="button" onClick={retry}>
            Thử lại
          </Button>
        }
      />
    );
  if (state.strips.length === 0) return empty;
  if (!roomId) return <OwnStrips strips={state.strips} onSaved={markSaved} />;
  return (
    <StripCards label="Danh sách strip" strips={state.strips} roomId={roomId} onSaved={markSaved} />
  );
}

/** Gallery of one room. `app/room/[id]/(call)/gallery/page.tsx` mounts it with the room id. */
export function RoomGallery({ roomId }: { roomId: string }) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 pt-3 pb-5 sm:px-6 sm:pt-5">
      <RoomHeader place="gallery" />
      <h1 className="font-display text-2xl sm:text-4xl">Gallery của room</h1>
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

/** The signed-in user's strips. */
export function PersonalGallery() {
  return (
    <main
      data-slot="gallery-page"
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10"
    >
      <header className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-3xl sm:text-5xl">Thư viện ảnh</h1>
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
