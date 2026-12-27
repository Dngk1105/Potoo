"use client";

import { useTranslations } from "next-intl";
import Image from "next/image";
import * as React from "react";
import { Button } from "@/core/ui";
import { drawStrip, type ListedStrip, type StripImageSource } from "@/modules/strip";
import { stripAlt } from "../logic/when";

export function sourceOf(strip: ListedStrip): StripImageSource {
  return {
    shot: (ref) => (ref.shotId ? (strip.shotUrls?.[ref.shotId] ?? null) : null),
    mask: (ref) => (ref.shotId ? (strip.maskUrls?.[ref.shotId] ?? null) : null),
    asset: (path) => strip.assetUrls?.[path] ?? null,
  };
}

/**
 * Opens a strip. The button is laid over the thumbnail instead of wrapping it, because the thumbnail
 * may hold its own button (retry) and a button cannot sit inside a button.
 */
export function StripOpener({
  label,
  onOpen,
  dataSlot,
  children,
}: {
  label: string;
  onOpen: () => void;
  dataSlot?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative w-full transition-transform hover:-translate-y-1.5 hover:-rotate-1 motion-reduce:hover:translate-y-0 motion-reduce:hover:rotate-0">
      {children}
      <button
        type="button"
        data-slot={dataSlot}
        aria-label={label}
        className="absolute inset-0 cursor-zoom-in rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        onClick={onOpen}
      />
    </div>
  );
}

type Drawn = { src: string; width: number; height: number };

export function StripThumbnail({ strip }: { strip: ListedStrip }) {
  const t = useTranslations("gallery.stripThumbnail");
  const [pic, setPic] = React.useState<Drawn | "failed" | null>(null);
  const [tries, setTries] = React.useState(0);
  const [near, setNear] = React.useState(false);
  const box = React.useRef<HTMLDivElement>(null);
  // Drawing one takes several photos, so only those about to be seen are drawn.
  React.useEffect(() => {
    if (!box.current) return;
    const observer = new IntersectionObserver(([entry]) => entry?.isIntersecting && setNear(true), {
      rootMargin: "400px",
    });
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  React.useEffect(() => {
    if (!strip.doc || !near) return;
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
  }, [strip, tries, near]);
  if (pic === "failed")
    return (
      <div
        data-slot="strip-thumbnail-failed"
        className="flex aspect-3/5 w-full flex-col items-center justify-center gap-2 rounded-md bg-muted p-2 text-center text-sm text-muted-foreground"
      >
        <p>{t("failed")}</p>
        <Button
          type="button"
          size="sm"
          variant="mint"
          className="relative z-10"
          onClick={() => {
            setPic(null);
            setTries((count) => count + 1);
          }}
        >
          {t("retry")}
        </Button>
      </div>
    );
  if (!pic)
    return (
      <div
        ref={box}
        className="aspect-3/5 w-full animate-pulse rounded-md bg-muted motion-reduce:animate-none"
        aria-hidden="true"
      />
    );
  // The picture is drawn in the browser, so there is nothing for the image optimizer to do.
  return (
    <Image
      unoptimized
      src={pic.src}
      width={pic.width}
      height={pic.height}
      alt={stripAlt(strip.createdAt, strip.doc?.members?.length ?? 1)}
      className="mx-auto max-h-96 w-auto rounded-md border"
    />
  );
}
