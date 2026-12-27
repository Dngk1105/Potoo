"use client";

import { useTranslations } from "next-intl";
import * as React from "react";
import type { PersonLook } from "@/core/contracts";
import { canvasFilter, placeAccessory, placeShot, type FaceBox } from "@/modules/strip";
import { filterOf, wearing } from "../logic/catalog";
import { createEffectSampler } from "../state/effect-sampling";
import { findFace } from "../state/find-face";

/** Video tiles are 4:3. */
const TILE = { x: 0, y: 0, width: 160, height: 120 };
const LOOK_EVERY_MS = 125;

type WornProps = { video: HTMLVideoElement; names: readonly string[]; mirrored: boolean };

function Worn({ video, names, mirrored }: WornProps) {
  const t = useTranslations("studio.effects.liveLook");
  const [face, setFace] = React.useState<FaceBox | null>(null);
  React.useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const sample = createEffectSampler(performance.now());
    async function look() {
      const start = performance.now();
      const found = await findFace(video, (at, duration) => {
        if (!stopped) sample(at, duration);
      });
      if (stopped) return;
      setFace(found);
      // Four tiles do this at once, so each rests three times as long as it took.
      const spent = performance.now() - start;
      timer = setTimeout(() => void look(), Math.max(LOOK_EVERY_MS, spent * 3));
    }
    void look();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [video]);

  if (!face)
    return (
      <p className="pointer-events-none absolute inset-x-2 top-2 rounded-md bg-background/80 px-2 py-1 text-center text-xs text-foreground">
        {t("findingFace")}
      </p>
    );
  const rect = placeShot(TILE, face.aspect, null);
  return (
    <svg
      data-slot="live-accessories"
      viewBox={`0 0 ${TILE.width} ${TILE.height}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[3] size-full overflow-hidden rounded-[14px] border-2 border-transparent"
    >
      <g transform={mirrored ? `translate(${TILE.width} 0) scale(-1 1)` : undefined}>
        {wearing(names).map((accessory) => {
          const { x, y, size, rotation } = placeAccessory(rect, face, accessory);
          const corner = -size / 2;
          return (
            <image
              key={accessory.id}
              href={accessory.asset}
              width={size}
              height={size}
              transform={`translate(${x} ${y}) rotate(${rotation}) translate(${corner} ${corner})`}
            />
          );
        })}
      </g>
    </svg>
  );
}

export type LiveLookProps = {
  look: PersonLook | undefined;
  /** The video inside `children`, to find the face in. */
  video: HTMLVideoElement | undefined;
  mirrored: boolean;
  children: React.ReactNode;
  /** Off where the tile draws `WornLayer` over its own video, below which it shows more. */
  layer?: boolean;
};

export type WornLayerProps = Pick<LiveLookProps, "look" | "video" | "mirrored">;

/** The accessories someone wears, laid over their video. */
export function WornLayer({ look, video, mirrored }: WornLayerProps) {
  if (!video || !look || look.accessories.length === 0) return null;
  return <Worn video={video} names={look.accessories} mirrored={mirrored} />;
}

/** Around a person's video tile: the filter and accessories they chose. */
export function LiveLook({ look, video, mirrored, children, layer = true }: LiveLookProps) {
  const filter = { "--look-filter": canvasFilter(filterOf(look?.filter)) } as React.CSSProperties;
  return (
    <div
      data-slot="live-look"
      data-filter={look?.filter ?? undefined}
      style={filter}
      className="relative [&_video]:[filter:var(--look-filter)]"
    >
      {children}
      {layer ? <WornLayer look={look} video={video} mirrored={mirrored} /> : null}
    </div>
  );
}
