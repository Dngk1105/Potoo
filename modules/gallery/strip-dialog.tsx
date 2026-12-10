"use client";

import * as React from "react";
import Image from "next/image";
import { Download, Pencil, Save, Send, Trash2 } from "lucide-react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  toast,
} from "@/core/ui";
import {
  canSharePictures,
  deleteStrip,
  fetchStrip,
  sharePng,
  stripPng,
  type ListedStrip,
} from "@/modules/strip";
import { sourceOf } from "./strip-thumbnail";
import { dayLabel, stripAlt } from "./when";

type Picture = { file: File; url: string; width: number; height: number };

async function load(strip: ListedStrip, roomId?: string): Promise<Picture> {
  const full = await fetchStrip(strip.id, { roomId });
  if (!full) throw new Error("Strip is not available");
  const file = await stripPng(full.doc, sourceOf(full), `photobooth-${strip.id.slice(0, 8)}`);
  const { width, height } = full.doc.frame;
  return { file, url: URL.createObjectURL(file), width, height };
}

function usePicture(strip: ListedStrip, roomId?: string) {
  const [state, setState] = React.useState<Picture | "loading" | "failed">("loading");
  const [tries, setTries] = React.useState(0);
  React.useEffect(() => {
    let left = false;
    let made: Picture | null = null;
    load(strip, roomId)
      .then((picture) => {
        made = picture;
        if (left) URL.revokeObjectURL(picture.url);
        else setState(picture);
      })
      .catch(() => !left && setState("failed"));
    return () => {
      left = true;
      if (made) URL.revokeObjectURL(made.url);
    };
  }, [strip, roomId, tries]);
  const retry = () => {
    setState("loading");
    setTries((count) => count + 1);
  };
  return { state, retry };
}

function BigPicture({
  strip,
  state,
  onRetry,
}: {
  strip: ListedStrip;
  state: Picture | "loading" | "failed";
  onRetry: () => void;
}) {
  if (state === "loading")
    return (
      <div
        role="status"
        aria-label="Đang mở strip"
        className="h-[60dvh] w-full animate-pulse rounded-md bg-muted motion-reduce:animate-none"
      />
    );
  if (state === "failed")
    return (
      <div
        role="alert"
        className="flex h-40 flex-col items-center justify-center gap-3 text-center"
      >
        <p>Chưa tải đủ ảnh của strip này.</p>
        <Button type="button" variant="outline" onClick={onRetry}>
          Thử lại
        </Button>
      </div>
    );
  return (
    <Image
      unoptimized
      src={state.url}
      width={state.width}
      height={state.height}
      alt={stripAlt(strip.createdAt, strip.doc?.members?.length ?? 1)}
      className="mx-auto max-h-[60dvh] w-auto rounded-md border"
    />
  );
}

function DeleteStrip({ strip, onDeleted }: { strip: ListedStrip; onDeleted: () => void }) {
  const [asking, setAsking] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  async function remove() {
    setBusy(true);
    if (await deleteStrip(strip.id)) {
      toast({ title: "Đã xoá strip" });
      onDeleted();
      return;
    }
    toast({ title: "Chưa xoá được. Thử lại sau ít giây.", variant: "destructive" });
    setBusy(false);
  }

  if (!asking)
    return (
      <Button
        type="button"
        variant="ghost"
        className="text-destructive"
        data-slot="gallery-delete-button"
        onClick={() => setAsking(true)}
      >
        <Trash2 aria-hidden="true" />
        Xoá
      </Button>
    );
  return (
    <div role="alert" className="flex w-full flex-wrap items-center gap-2">
      <p className="w-full text-sm">
        Xoá hẳn strip này khỏi Gallery của bạn? Không lấy lại được. Bản của những người khác vẫn
        còn.
      </p>
      <Button
        type="button"
        variant="destructive"
        data-slot="gallery-confirm-delete"
        disabled={busy}
        onClick={() => void remove()}
      >
        {busy ? "Đang xoá…" : "Xoá strip"}
      </Button>
      <Button type="button" variant="outline" disabled={busy} onClick={() => setAsking(false)}>
        Giữ lại
      </Button>
    </div>
  );
}

export type StripDialogProps = {
  strip: ListedStrip;
  roomId?: string;
  /** Null when it is saved already. */
  onSave: (() => void) | null;
  busy: boolean;
  onEdit: () => void;
  onClose: () => void;
  onDeleted: () => void;
};

/** One strip, large: to look at, send, edit or delete. */
export function StripDialog({
  strip,
  roomId,
  onSave,
  busy,
  onEdit,
  onClose,
  onDeleted,
}: StripDialogProps) {
  const { state, retry } = usePicture(strip, roomId);
  const canShare = canSharePictures();

  async function send(picture: Picture) {
    if ((await sharePng(picture.file)) === "downloaded") toast({ title: "Đã tải ảnh về máy" });
  }

  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent
        data-slot="strip-dialog"
        className="max-h-dvh overflow-y-auto p-4 sm:max-w-xl sm:p-6"
      >
        <DialogHeader>
          <DialogTitle>{dayLabel(strip.createdAt)}</DialogTitle>
          <DialogDescription>
            {strip.doc?.members?.length ?? 1} người trong strip này.
          </DialogDescription>
        </DialogHeader>
        <BigPicture strip={strip} state={state} onRetry={retry} />
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            data-slot="strip-dialog-send"
            disabled={typeof state === "string"}
            onClick={() => typeof state !== "string" && void send(state)}
          >
            {canShare ? <Send aria-hidden="true" /> : <Download aria-hidden="true" />}
            {canShare ? "Gửi ảnh" : "Tải ảnh"}
          </Button>
          {onSave ? (
            <Button type="button" variant="outline" disabled={busy} onClick={onSave}>
              <Save aria-hidden="true" />
              Lưu
            </Button>
          ) : null}
          <Button type="button" variant="outline" disabled={busy} onClick={onEdit}>
            <Pencil aria-hidden="true" />
            Chỉnh
          </Button>
          {strip.kind === "personal" ? <DeleteStrip strip={strip} onDeleted={onDeleted} /> : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
