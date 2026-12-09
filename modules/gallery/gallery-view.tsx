"use client";

import * as React from "react";
import Link from "next/link";
import { Camera, Images, SlidersHorizontal, Trash2 } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  cn,
  useToast,
} from "@/core/ui";
import {
  deletePersonalStripDraft,
  listPersonalStripDrafts,
  subscribePersonalStripDrafts,
  type PersonalStripDraft,
} from "./strip-draft-store";

export interface GalleryViewProps {
  initialDrafts?: readonly PersonalStripDraft[];
  ownerId?: string | null;
}

function getPreviewGridClass(slotCount: number): string {
  if (slotCount === 2 || slotCount === 3) {
    return "grid grid-cols-1 gap-1.5";
  }
  return "grid grid-cols-2 gap-1.5";
}

function getFilterClass(filter: PersonalStripDraft["canvasJson"]["filter"]): string {
  switch (filter) {
    case "bw":
      return "grayscale contrast-110";
    case "warm":
      return "sepia-50 contrast-105";
    case "cool":
      return "saturate-75 contrast-105";
    default:
      return "";
  }
}

function formatDraftDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
      day: "2-digit",
      month: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function GalleryView({ initialDrafts, ownerId = null }: GalleryViewProps) {
  const { toast } = useToast();
  const [drafts, setDrafts] = React.useState<readonly PersonalStripDraft[]>(
    () => initialDrafts ?? listPersonalStripDrafts(ownerId),
  );
  const [pendingDelete, setPendingDelete] = React.useState<PersonalStripDraft | null>(null);

  React.useEffect(() => {
    if (initialDrafts !== undefined) {
      return;
    }
    const refresh = () => {
      setDrafts(listPersonalStripDrafts(ownerId));
    };
    refresh();
    return subscribePersonalStripDrafts(refresh);
  }, [initialDrafts, ownerId]);

  const handleConfirmDelete = React.useCallback(() => {
    if (!pendingDelete) return;
    deletePersonalStripDraft(pendingDelete.id);
    setDrafts((previous) => previous.filter((item) => item.id !== pendingDelete.id));
    toast({
      title: "Đã xóa bản nháp strip",
      description: pendingDelete.title,
    });
    setPendingDelete(null);
  }, [pendingDelete, toast]);

  return (
    <main
      data-slot="gallery-page"
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10"
    >
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">
            Thư viện ảnh
          </h1>
          <p className="text-sm text-muted-foreground">
            Quản lý các bản nháp strip cá nhân đã lưu sau khi chụp để mở chỉnh ảnh riêng bất cứ lúc
            nào.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" data-slot="gallery-draft-count">
            {drafts.length} bản nháp
          </Badge>
          <Button asChild variant="default">
            <Link href="/room">
              <Camera className="size-4" aria-hidden="true" />
              <span>Chụp phiên mới</span>
            </Link>
          </Button>
        </div>
      </header>

      {drafts.length === 0 ? (
        <EmptyState
          icon={<Images className="size-6" aria-hidden="true" />}
          badge={<Badge variant="outline">Trống</Badge>}
          title="Chưa có strip nào được lưu"
          description="Hoàn tất một phiên chụp và chọn Lưu để chỉnh sau để bản nháp xuất hiện tại đây."
          action={
            <Button asChild variant="default" size="lg">
              <Link href="/room">
                <Camera className="size-4" aria-hidden="true" />
                <span>Vào phòng chụp ảnh</span>
              </Link>
            </Button>
          }
        />
      ) : (
        <section
          aria-label="Danh sách strip đã lưu"
          data-slot="gallery-grid"
          className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
        >
          {drafts.map((draft) => {
            const filterClass = getFilterClass(draft.canvasJson.filter);
            return (
              <Card
                key={draft.id}
                data-slot="gallery-strip-card"
                data-strip-id={draft.id}
                className="flex flex-col justify-between"
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <CardTitle className="truncate text-base">{draft.title}</CardTitle>
                      <CardDescription className="text-xs">
                        {draft.frameLabel} · {draft.slotCount} slot ·{" "}
                        {formatDraftDate(draft.updatedAt)}
                      </CardDescription>
                    </div>
                    <Badge variant="secondary">Bản nháp</Badge>
                  </div>
                </CardHeader>

                <CardContent className="space-y-3 pb-4">
                  <div
                    className={cn(
                      "rounded-lg border border-border p-2.5",
                      draft.canvasJson.frameTone === "dark"
                        ? "bg-primary text-primary-foreground"
                        : draft.canvasJson.frameTone === "muted"
                          ? "bg-secondary text-secondary-foreground"
                          : "bg-card text-card-foreground",
                    )}
                  >
                    <div className={getPreviewGridClass(draft.slotCount)}>
                      {Array.from({ length: draft.slotCount }).map((_, index) => {
                        const shot = draft.shots[index];
                        return (
                          <div
                            key={`${draft.id}-slot-${index}`}
                            className="flex aspect-4/3 items-center justify-center overflow-hidden rounded-sm border border-border bg-muted text-xs text-muted-foreground"
                          >
                            {shot?.dataUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={shot.dataUrl}
                                alt={`Shot ${index + 1}`}
                                className={cn("h-full w-full object-cover", filterClass)}
                              />
                            ) : (
                              <span>Shot #{index + 1}</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2 border-t border-border/60 pt-1.5 text-xs">
                      <span className="truncate font-display font-semibold">
                        {draft.canvasJson.caption}
                      </span>
                      {draft.canvasJson.stickers.length > 0 ? (
                        <span className="shrink-0 opacity-75">
                          {draft.canvasJson.stickers.length} sticker
                        </span>
                      ) : null}
                    </div>
                  </div>
                </CardContent>

                <CardFooter className="flex items-center gap-2 pt-0">
                  <Button
                    asChild
                    variant="default"
                    size="sm"
                    data-slot="gallery-open-studio-button"
                    className="flex-1"
                  >
                    <Link href={`/studio?stripId=${encodeURIComponent(draft.id)}`}>
                      <SlidersHorizontal className="size-4" aria-hidden="true" />
                      <span>Chỉnh ảnh</span>
                    </Link>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label={`Xóa ${draft.title}`}
                    data-slot="gallery-delete-button"
                    onClick={() => setPendingDelete(draft)}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </section>
      )}

      <Dialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
      >
        <DialogContent data-slot="gallery-delete-dialog">
          <DialogHeader>
            <DialogTitle>Xóa bản nháp strip?</DialogTitle>
            <DialogDescription>
              Bản nháp &ldquo;{pendingDelete?.title}&rdquo; sẽ bị xóa khỏi Thư viện ảnh. Thao tác
              này không thể hoàn tác.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setPendingDelete(null)}>
              Hủy
            </Button>
            <Button
              type="button"
              variant="destructive"
              data-slot="gallery-confirm-delete-button"
              onClick={handleConfirmDelete}
            >
              Xóa bản nháp
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
