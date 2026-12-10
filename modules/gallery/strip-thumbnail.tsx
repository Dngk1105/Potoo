"use client";

import * as React from "react";
import Image from "next/image";
import { drawStrip, type StripImageSource } from "@/modules/strip";
import type { GalleryStrip } from "./strip-api";

export function sourceOf(strip: GalleryStrip): StripImageSource {
  return {
    shot: (ref) => (ref.shotId ? (strip.shotUrls?.[ref.shotId] ?? null) : null),
    mask: (ref) => (ref.shotId ? (strip.maskUrls?.[ref.shotId] ?? null) : null),
    asset: (path) => strip.assetUrls?.[path] ?? null,
  };
}

export function StripThumbnail({ strip }: { strip: GalleryStrip }) {
  const [pic, setPic] = React.useState<{ src: string; width: number; height: number } | null>(null);
  React.useEffect(() => {
    if (!strip.doc) return;
    let alive = true;
    drawStrip(strip.doc, sourceOf(strip), { width: 360, background: "#ffffff" })
      .then((canvas) => {
        if (!alive) return;
        setPic({
          src: canvas.toDataURL("image/jpeg", 0.85),
          width: canvas.width,
          height: canvas.height,
        });
      })
      .catch(() => {
        if (alive) setPic(null);
      });
    return () => {
      alive = false;
    };
  }, [strip]);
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
