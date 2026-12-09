"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Camera,
  Download,
  Images,
  Palette,
  Save,
  SlidersHorizontal,
  Sparkles,
  Sticker,
  X,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  Input,
  cn,
  useToast,
} from "@/core/ui";
import {
  listPersonalStripDrafts,
  subscribePersonalStripDrafts,
  updatePersonalStripCanvas,
  type PersonalStripCanvasJson,
  type PersonalStripDraft,
  type PersonalStripFilterId,
  type PersonalStripFrameTone,
  type PersonalStripSticker,
} from "@/modules/gallery";

export interface StudioEditorViewProps {
  initialStripId?: string | null;
  initialDrafts?: readonly PersonalStripDraft[];
}

export const STUDIO_FRAME_TONES: readonly {
  readonly id: PersonalStripFrameTone;
  readonly label: string;
}[] = [
  { id: "light", label: "Sáng" },
  { id: "muted", label: "Trung tính" },
  { id: "dark", label: "Tối" },
];

export const STUDIO_FILTERS: readonly {
  readonly id: PersonalStripFilterId;
  readonly label: string;
  readonly cssClass: string;
  readonly canvasFilter: string;
}[] = [
  { id: "original", label: "Gốc", cssClass: "", canvasFilter: "none" },
  {
    id: "bw",
    label: "Trắng đen",
    cssClass: "grayscale contrast-110",
    canvasFilter: "grayscale(100%) contrast(110%)",
  },
  {
    id: "warm",
    label: "Film ấm",
    cssClass: "sepia-50 contrast-105",
    canvasFilter: "sepia(35%) contrast(105%)",
  },
  {
    id: "cool",
    label: "Film lạnh",
    cssClass: "saturate-75 contrast-105",
    canvasFilter: "saturate(75%) contrast(108%)",
  },
];

export const STUDIO_STICKER_CATALOG: readonly string[] = [
  "POTOO",
  "2026",
  "BESTIES",
  "MEMORIES",
  "SMILE",
  "SNAP",
];

function getStudioGridClass(slotCount: number): string {
  if (slotCount === 2 || slotCount === 3) {
    return "grid grid-cols-1 gap-2.5";
  }
  return "grid grid-cols-2 gap-2.5";
}

function getFilterSpec(filterId: PersonalStripFilterId) {
  return STUDIO_FILTERS.find((item) => item.id === filterId) ?? STUDIO_FILTERS[0];
}

function drawCoverImage(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
): void {
  const swOrig = image.naturalWidth;
  const shOrig = image.naturalHeight;
  if (!swOrig || !shOrig || !dw || !dh) return;
  const srcRatio = swOrig / shOrig;
  const dstRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = swOrig;
  let sh = shOrig;
  if (srcRatio > dstRatio) {
    sw = shOrig * dstRatio;
    sx = (swOrig - sw) / 2;
  } else if (srcRatio < dstRatio) {
    sh = swOrig / dstRatio;
    sy = (shOrig - sh) / 2;
  }
  context.drawImage(image, sx, sy, sw, sh, dx, dy, dw, dh);
}

async function exportPersonalStripPng(
  draft: PersonalStripDraft,
  canvasJson: PersonalStripCanvasJson,
): Promise<void> {
  if (typeof document === "undefined") return;

  const cols = draft.slotCount === 2 || draft.slotCount === 3 ? 1 : 2;
  const rows = Math.ceil(draft.slotCount / cols);
  const padding = 48;
  const gap = 24;
  const slotWidth = cols === 1 ? 504 : 420;
  const slotHeight = cols === 1 ? 360 : 320;
  const footerHeight = 96;

  const width = padding * 2 + cols * slotWidth + (cols - 1) * gap;
  const height = padding * 2 + rows * slotHeight + (rows - 1) * gap + footerHeight;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return;

  const styles = window.getComputedStyle(document.documentElement);
  const lightSurface = styles.getPropertyValue("--strip-light-surface").trim() || "Canvas";
  const lightInk = styles.getPropertyValue("--strip-light-ink").trim() || "CanvasText";
  const mutedSurface = styles.getPropertyValue("--strip-muted-surface").trim() || "Canvas";
  const mutedInk = styles.getPropertyValue("--strip-muted-ink").trim() || "CanvasText";
  const darkSurface = styles.getPropertyValue("--strip-dark-surface").trim() || "CanvasText";
  const darkInk = styles.getPropertyValue("--strip-dark-ink").trim() || "Canvas";
  const mutedColor = styles.getPropertyValue("--muted").trim() || "Canvas";
  const borderColor = styles.getPropertyValue("--border").trim() || "CanvasText";

  const surfaceColor =
    canvasJson.frameTone === "dark"
      ? darkSurface
      : canvasJson.frameTone === "muted"
        ? mutedSurface
        : lightSurface;
  const textColor =
    canvasJson.frameTone === "dark"
      ? darkInk
      : canvasJson.frameTone === "muted"
        ? mutedInk
        : lightInk;
  const stickerBgColor = canvasJson.frameTone === "dark" ? lightSurface : darkSurface;
  const stickerFgColor = canvasJson.frameTone === "dark" ? lightInk : darkInk;

  context.fillStyle = surfaceColor;
  context.fillRect(0, 0, width, height);

  const filterSpec = getFilterSpec(canvasJson.filter);

  for (let index = 0; index < draft.slotCount; index += 1) {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const x = padding + col * (slotWidth + gap);
    const y = padding + row * (slotHeight + gap);
    const shot = draft.shots[index];

    context.fillStyle = mutedColor;
    context.fillRect(x, y, slotWidth, slotHeight);

    if (shot?.dataUrl) {
      const image = new Image();
      await new Promise<void>((resolve) => {
        image.onload = () => resolve();
        image.onerror = () => resolve();
        image.src = shot.dataUrl ?? "";
      });
      if (image.naturalWidth > 0) {
        context.save();
        context.filter = filterSpec.canvasFilter;
        drawCoverImage(context, image, x, y, slotWidth, slotHeight);
        context.restore();
      }
    } else {
      context.fillStyle = textColor;
      context.font = "600 28px sans-serif";
      context.textAlign = "center";
      context.fillText(`Shot #${index + 1}`, x + slotWidth / 2, y + slotHeight / 2);
    }

    context.strokeStyle = borderColor;
    context.lineWidth = 3;
    context.strokeRect(x, y, slotWidth, slotHeight);
  }

  for (const sticker of canvasJson.stickers) {
    const sx = (sticker.xPercent / 100) * width;
    const sy = (sticker.yPercent / 100) * (height - footerHeight);
    context.save();
    context.font = "700 22px sans-serif";
    const metrics = context.measureText(sticker.label);
    const pillWidth = metrics.width + 28;
    const pillHeight = 38;
    context.fillStyle = stickerBgColor;
    context.fillRect(sx - pillWidth / 2, sy - pillHeight / 2, pillWidth, pillHeight);
    context.fillStyle = stickerFgColor;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(sticker.label, sx, sy);
    context.restore();
  }

  context.fillStyle = textColor;
  context.font = "700 32px sans-serif";
  context.textAlign = "center";
  context.textBaseline = "alphabetic";
  context.fillText(canvasJson.caption || "Phô tô bút", width / 2, height - 38);

  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = `potoo-studio-${draft.id}.png`;
  link.click();
}

export function StudioEditorView({ initialStripId = null, initialDrafts }: StudioEditorViewProps) {
  const { toast } = useToast();
  const [drafts, setDrafts] = React.useState<readonly PersonalStripDraft[]>(
    () => initialDrafts ?? [],
  );

  // Track manual strip selection scoped to the current URL `initialStripId` so query param changes take effect immediately.
  const [manualSelection, setManualSelection] = React.useState<{
    readonly forInitialId: string | null;
    readonly stripId: string;
  } | null>(null);

  const selectedStripId =
    manualSelection && manualSelection.forInitialId === initialStripId
      ? manualSelection.stripId
      : (initialStripId ?? drafts[0]?.id ?? null);

  const activeDraft = React.useMemo(() => {
    if (!selectedStripId) return drafts[0] ?? null;
    return drafts.find((item) => item.id === selectedStripId) ?? drafts[0] ?? null;
  }, [drafts, selectedStripId]);

  const [editedCanvasById, setEditedCanvasById] = React.useState<
    Record<string, PersonalStripCanvasJson>
  >({});
  const [exportDialogOpen, setExportDialogOpen] = React.useState(false);
  const [isExporting, setIsExporting] = React.useState(false);

  const canvasDraft = React.useMemo<PersonalStripCanvasJson>(
    () =>
      activeDraft
        ? (editedCanvasById[activeDraft.id] ?? activeDraft.canvasJson)
        : {
            version: 1,
            framePresetId: "slots-4",
            frameTone: "light",
            filter: "original",
            caption: "Phô tô bút",
            stickers: [],
          },
    [activeDraft, editedCanvasById],
  );
  const hasUnsavedChanges = Boolean(activeDraft && editedCanvasById[activeDraft.id]);

  React.useEffect(() => {
    if (initialDrafts !== undefined) return;
    const refresh = () => {
      setDrafts(listPersonalStripDrafts());
    };
    refresh();
    return subscribePersonalStripDrafts(refresh);
  }, [initialDrafts]);

  const updateCanvas = React.useCallback(
    (updater: (current: PersonalStripCanvasJson) => PersonalStripCanvasJson) => {
      if (!activeDraft) return;
      setEditedCanvasById((previous) => {
        const base = previous[activeDraft.id] ?? activeDraft.canvasJson;
        return {
          ...previous,
          [activeDraft.id]: updater(base),
        };
      });
    },
    [activeDraft],
  );

  const handleAddSticker = React.useCallback(
    (label: string) => {
      updateCanvas((current) => {
        const index = current.stickers.length;
        const nextSticker: PersonalStripSticker = {
          id: `stk-${Date.now()}-${index}`,
          label,
          xPercent: 20 + ((index * 23) % 60),
          yPercent: 16 + ((index * 19) % 65),
        };
        return {
          ...current,
          stickers: [...current.stickers, nextSticker],
        };
      });
    },
    [updateCanvas],
  );

  const handleRemoveSticker = React.useCallback(
    (stickerId: string) => {
      updateCanvas((current) => ({
        ...current,
        stickers: current.stickers.filter((item) => item.id !== stickerId),
      }));
    },
    [updateCanvas],
  );

  const handleSaveDraft = React.useCallback(() => {
    if (!activeDraft) return;
    const saved = updatePersonalStripCanvas(activeDraft.id, canvasDraft);
    if (saved) {
      setDrafts(listPersonalStripDrafts());
      setEditedCanvasById((previous) => {
        const next = { ...previous };
        delete next[activeDraft.id];
        return next;
      });
      toast({
        title: "Đã lưu bản nháp để chỉnh sửa sau",
        description: "Bản chỉnh sửa canvas_json đã được cập nhật trong Thư viện ảnh.",
        variant: "accent",
      });
    }
  }, [activeDraft, canvasDraft, toast]);

  const handleConfirmExport = React.useCallback(async () => {
    if (!activeDraft) return;
    setExportDialogOpen(false);
    setIsExporting(true);
    try {
      await exportPersonalStripPng(activeDraft, canvasDraft);
      toast({
        title: "Đã xuất ảnh PNG thành công",
        description: "Ảnh đã tải về máy mà không ghi đè bản nháp chỉnh sửa.",
        variant: "accent",
      });
    } catch {
      toast({
        title: "Không thể xuất ảnh PNG",
        description: "Kiểm tra hỗ trợ canvas trên trình duyệt và thử lại.",
        variant: "destructive",
      });
    } finally {
      setIsExporting(false);
    }
  }, [activeDraft, canvasDraft, toast]);

  if (!activeDraft) {
    return (
      <main
        data-slot="studio-page"
        className="mx-auto flex w-full max-w-4xl flex-1 items-center justify-center px-4 py-12"
      >
        <EmptyState
          headingAs="h1"
          icon={<SlidersHorizontal className="size-6" aria-hidden="true" />}
          badge={<Badge variant="outline">Chỉnh ảnh riêng</Badge>}
          title="Chưa có bản nháp nào để chỉnh sửa"
          description="Hãy chụp một phiên ảnh và chọn Lưu để chỉnh sau, hoặc mở từ Thư viện ảnh."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Button asChild variant="default">
                <Link href="/room">
                  <Camera className="size-4" aria-hidden="true" />
                  <span>Đi chụp ảnh</span>
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/gallery">
                  <Images className="size-4" aria-hidden="true" />
                  <span>Mở Thư viện ảnh</span>
                </Link>
              </Button>
            </div>
          }
        />
      </main>
    );
  }

  const filterSpec = getFilterSpec(canvasDraft.filter);

  return (
    <main
      data-slot="studio-page"
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10"
    >
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">
            Chỉnh ảnh cá nhân
          </h1>
          <p className="text-sm text-muted-foreground">
            Mỗi người tự chỉnh frame, bộ lọc và sticker trên bản strip của riêng mình.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasUnsavedChanges ? (
            <Badge variant="outline" data-slot="studio-unsaved-badge">
              Có thay đổi chưa lưu
            </Badge>
          ) : (
            <Badge variant="secondary">Đã đồng bộ bản nháp</Badge>
          )}
          <Button asChild variant="outline" size="sm">
            <Link href="/gallery">
              <Images className="size-4" aria-hidden="true" />
              <span>Thư viện ảnh</span>
            </Link>
          </Button>
        </div>
      </header>

      {drafts.length > 1 ? (
        <div
          data-slot="studio-draft-switcher"
          className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-secondary p-2.5"
        >
          <span className="px-1 text-xs font-semibold text-muted-foreground uppercase">
            Chọn strip:
          </span>
          {drafts.map((item) => {
            const isSelected = item.id === activeDraft.id;
            return (
              <Button
                key={item.id}
                type="button"
                size="sm"
                variant={isSelected ? "default" : "outline"}
                onClick={() =>
                  setManualSelection({ forInitialId: initialStripId, stripId: item.id })
                }
              >
                {item.title}
              </Button>
            );
          })}
        </div>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Live personal strip preview */}
        <section
          aria-label="Xem trước strip chỉnh ảnh"
          data-slot="studio-preview-column"
          className="flex flex-col items-center gap-3 lg:col-span-6"
        >
          <Card variant="photoFrame" className="w-full max-w-md">
            <div
              data-slot="studio-canvas-preview"
              data-frame-tone={canvasDraft.frameTone}
              data-filter={canvasDraft.filter}
              className={cn(
                "relative space-y-3 rounded-md border border-border p-3.5 transition-colors",
                canvasDraft.frameTone === "dark"
                  ? "bg-strip-dark-surface text-strip-dark-ink"
                  : canvasDraft.frameTone === "muted"
                    ? "bg-strip-muted-surface text-strip-muted-ink"
                    : "bg-strip-light-surface text-strip-light-ink",
              )}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-display font-semibold">{activeDraft.frameLabel}</span>
                <span className="opacity-75">{activeDraft.slotCount} slot</span>
              </div>

              <div className={cn("relative", getStudioGridClass(activeDraft.slotCount))}>
                {Array.from({ length: activeDraft.slotCount }).map((_, index) => {
                  const shot = activeDraft.shots[index];
                  return (
                    <div
                      key={`${activeDraft.id}-preview-${index}`}
                      className="flex aspect-4/3 items-center justify-center overflow-hidden rounded-md border border-border bg-muted text-xs text-muted-foreground"
                    >
                      {shot?.dataUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={shot.dataUrl}
                          alt={`Shot ${index + 1}`}
                          className={cn("h-full w-full object-cover", filterSpec.cssClass)}
                        />
                      ) : (
                        <span>Shot #{index + 1}</span>
                      )}
                    </div>
                  );
                })}

                {canvasDraft.stickers.map((sticker) => (
                  <button
                    key={sticker.id}
                    type="button"
                    data-slot="studio-placed-sticker"
                    aria-label={`Gỡ sticker ${sticker.label}`}
                    onClick={() => handleRemoveSticker(sticker.id)}
                    style={{ left: `${sticker.xPercent}%`, top: `${sticker.yPercent}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 inline-flex min-h-8 items-center gap-1 rounded-full border border-border bg-primary px-2.5 py-1 font-display text-xs font-bold text-primary-foreground shadow-xs transition-opacity hover:opacity-85"
                  >
                    <span>{sticker.label}</span>
                    <X className="size-3" aria-hidden="true" />
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-sm">
                <span className="font-display font-semibold">
                  {canvasDraft.caption || "Phô tô bút"}
                </span>
                {activeDraft.roomCode ? (
                  <span className="font-mono text-xs opacity-75">{activeDraft.roomCode}</span>
                ) : null}
              </div>
            </div>
          </Card>
        </section>

        {/* Personal editing controls */}
        <section
          aria-label="Công cụ chỉnh ảnh"
          data-slot="studio-controls-column"
          className="flex flex-col gap-5 lg:col-span-6"
        >
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Palette className="size-4" aria-hidden="true" />
                <span>Khung viền (Frame)</span>
              </CardTitle>
              <CardDescription>Đổi tông nền khung cho bản strip của riêng bạn.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-3 gap-2">
              {STUDIO_FRAME_TONES.map((tone) => (
                <Button
                  key={tone.id}
                  type="button"
                  variant={canvasDraft.frameTone === tone.id ? "default" : "outline"}
                  aria-pressed={canvasDraft.frameTone === tone.id}
                  data-slot="studio-frame-tone-option"
                  data-tone={tone.id}
                  onClick={() => updateCanvas((current) => ({ ...current, frameTone: tone.id }))}
                >
                  {tone.label}
                </Button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="size-4" aria-hidden="true" />
                <span>Bộ lọc màu (Filter)</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {STUDIO_FILTERS.map((filter) => (
                <Button
                  key={filter.id}
                  type="button"
                  variant={canvasDraft.filter === filter.id ? "default" : "outline"}
                  aria-pressed={canvasDraft.filter === filter.id}
                  data-slot="studio-filter-option"
                  data-filter-id={filter.id}
                  onClick={() => updateCanvas((current) => ({ ...current, filter: filter.id }))}
                >
                  {filter.label}
                </Button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Sticker className="size-4" aria-hidden="true" />
                <span>Sticker &amp; Chú thích</span>
              </CardTitle>
              <CardDescription>
                Bấm để thêm sticker lên strip; bấm trực tiếp vào sticker trên ảnh để gỡ.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {STUDIO_STICKER_CATALOG.map((label) => (
                  <Button
                    key={label}
                    type="button"
                    size="sm"
                    variant="secondary"
                    data-slot="studio-add-sticker-button"
                    onClick={() => handleAddSticker(label)}
                  >
                    + {label}
                  </Button>
                ))}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="studio-caption-input"
                  className="block text-sm font-medium text-foreground"
                >
                  Dòng chữ cuối strip
                </label>
                <Input
                  id="studio-caption-input"
                  maxLength={60}
                  value={canvasDraft.caption}
                  onChange={(event) =>
                    updateCanvas((current) => ({ ...current, caption: event.target.value }))
                  }
                  placeholder="Nhập chú thích kỷ niệm"
                />
              </div>
            </CardContent>
          </Card>

          {/* 2 clear output buttons: Save draft vs Export PNG with confirmation dialog */}
          <Card data-slot="studio-output-actions">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Đầu ra</CardTitle>
              <CardDescription>
                Chọn <strong>Lưu để sửa</strong> nếu muốn giữ bản nháp trong Thư viện ảnh, hoặc{" "}
                <strong>Xuất ảnh</strong> để tải tệp PNG ngay.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Button
                type="button"
                variant="outline"
                size="lg"
                data-slot="studio-save-draft-button"
                onClick={handleSaveDraft}
              >
                <Save className="size-4" aria-hidden="true" />
                <span>Lưu để sửa</span>
              </Button>
              <Button
                type="button"
                variant="default"
                size="lg"
                disabled={isExporting}
                aria-haspopup="dialog"
                data-slot="studio-export-button"
                onClick={() => setExportDialogOpen(true)}
              >
                <Download className="size-4" aria-hidden="true" />
                <span>{isExporting ? "Đang xuất PNG…" : "Xuất ảnh"}</span>
              </Button>
            </CardContent>
          </Card>
        </section>
      </div>

      <Dialog open={exportDialogOpen} onOpenChange={setExportDialogOpen}>
        <DialogContent data-slot="studio-export-confirm-dialog">
          <DialogHeader>
            <DialogTitle>Xác nhận xuất ảnh PNG?</DialogTitle>
            <DialogDescription>
              Thao tác <strong>Xuất ảnh</strong> sẽ tải tệp PNG về máy và{" "}
              <strong>không lưu lại các thay đổi hiện tại để chỉnh sửa sau</strong>. Nếu muốn chỉnh
              tiếp lần sau, hãy bấm <strong>Lưu để sửa</strong> trước.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              data-slot="studio-export-cancel-button"
              onClick={() => setExportDialogOpen(false)}
            >
              Quay lại
            </Button>
            <Button
              type="button"
              variant="default"
              data-slot="studio-export-confirm-button"
              onClick={() => {
                void handleConfirmExport();
              }}
            >
              <Download className="size-4" aria-hidden="true" />
              <span>Xác nhận xuất PNG</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}

function StudioEditorConnected(props: Omit<StudioEditorViewProps, "initialStripId">) {
  const searchParams = useSearchParams();
  const stripId = searchParams.get("stripId")?.trim() || null;
  return <StudioEditorView {...props} initialStripId={stripId} />;
}

export function StudioEditor(props: Omit<StudioEditorViewProps, "initialStripId">) {
  return (
    <React.Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
          <div className="h-12 w-56 animate-pulse rounded-md bg-muted" />
          <div className="h-96 w-full animate-pulse rounded-lg border border-border bg-card" />
        </main>
      }
    >
      <StudioEditorConnected {...props} />
    </React.Suspense>
  );
}
