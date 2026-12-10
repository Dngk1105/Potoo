"use client";

import * as React from "react";
import Image from "next/image";
import { Button } from "@/core/ui";
import { drawStrip, type ListedStrip, type StripImageSource } from "@/modules/strip";

export function sourceOf(strip: ListedStrip): StripImageSource {
  return {
    shot: (ref) => (ref.shotId ? (strip.shotUrls?.[ref.shotId] ?? null) : null),
    mask: (ref) => (ref.shotId ? (strip.maskUrls?.[ref.shotId] ?? null) : null),
    asset: (path) => strip.assetUrls?.[path] ?? null,
  };
}

type Drawn = { src: string; width: number; height: number };

export function StripThumbnail({ strip }: { strip: ListedStrip }) {
  const [pic, setPic] = React.useState<Drawn | "failed" | null>(null);
  const [tries, setTries] = React.useState(0);
  React.useEffect(() => {
    if (!strip.doc) return;
    let alive = true;
    // What is there after a second try is all there is.
    const complete = tries === 0;
    drawStrip(strip.doc, sourceOf(strip), { width: 360, background: "#ffffff", complete })
      .then((canvas) => {
        if (!alive) return;
        setPic({
          src: canvas.toDataURL("image/jpeg", 0.85),
          width: canvas.width,
          height: canvas.height,
        });
      })
      .catch(() => {
        if (alive) setPic("failed");
      });
    return () => {
      alive = false;
    };
  }, [strip, tries]);
  if (pic === "failed")
    return (
      <div
        data-slot="strip-thumbnail-failed"
        className="flex aspect-3/5 w-full flex-col items-center justify-center gap-2 rounded-md bg-muted p-2 text-center text-sm text-muted-foreground"
      >
        <p>Chưa tải đủ ảnh</p>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            setPic(null);
            setTries((count) => count + 1);
          }}
        >
          Thử lại
        </Button>
      </div>
    );
  if (!pic)
    return (
      <div className="aspect-3/5 w-full animate-pulse rounded-md bg-muted" aria-hidden="true" />
    );
  // The picture is drawn in the browser, so there is nothing for the image optimizer to do.
  return (
    <Image
      unoptimized
      src={pic.src}
      width={pic.width}
      height={pic.height}
      alt="Strip"
      className="mx-auto max-h-96 w-auto rounded-md border"
    />
  );
}
