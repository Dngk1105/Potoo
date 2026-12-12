import * as React from "react";
import type { FrameSlot } from "@/core/contracts";
import { canvasFilter } from "../logic/filter";
import type { DrawImage } from "../logic/render";
import { placeAccessory, placeShot, type Box } from "../logic/shot";
import { useCutOut } from "./cut-out";
import { assetUrlOf } from "./draw-strip";

const noSignedAsset = () => null;

function Accessories({ image, rect }: { image: DrawImage; rect: Box }) {
  const { face } = image;
  if (!face) return null;
  return image.accessories.map((accessory) => {
    const href = assetUrlOf(accessory.asset, noSignedAsset);
    if (!href) return null;
    const { x, y, size, rotation } = placeAccessory(rect, face, accessory);
    return (
      <image
        key={accessory.id}
        data-slot="strip-accessory"
        href={href}
        x={x - size / 2}
        y={y - size / 2}
        width={size}
        height={size}
        transform={`rotate(${rotation} ${x} ${y})`}
      />
    );
  });
}

export type ShotImageProps = { image: DrawImage; href: string; clipId: string };

type SceneImageProps = { clip: FrameSlot; clipId: string; href: string | null };

export function SceneImage({ clip, clipId, href }: SceneImageProps) {
  if (!href) return null;
  return (
    <g clipPath={`url(#${clipId})`}>
      <image
        data-slot="strip-scene"
        href={href}
        x={clip.x}
        y={clip.y}
        width={clip.width}
        height={clip.height}
        preserveAspectRatio="xMidYMid slice"
      />
    </g>
  );
}

/** A shot without its background; nothing until it is cut out. */
export function CutOutImage({ maskUrl, ...photo }: ShotImageProps & { maskUrl: string }) {
  const href = useCutOut(photo.href, maskUrl);
  return href ? <ShotImage {...photo} href={href} /> : null;
}

/** One shot in its slot, the way `drawStrip` draws it. */
export function ShotImage({ image, href, clipId }: ShotImageProps) {
  const { x, width, mirrored, face, filter } = image;
  // Without a face the shot's shape is unknown and not needed: the middle is shown.
  const rect = face ? placeShot(image, face.aspect, face) : image;
  return (
    <g clipPath={`url(#${clipId})`}>
      <g transform={mirrored ? `translate(${2 * x + width} 0) scale(-1 1)` : undefined}>
        <image
          data-slot="strip-shot"
          href={href}
          x={rect.x}
          y={rect.y}
          width={rect.width}
          height={rect.height}
          preserveAspectRatio="xMidYMid slice"
          style={filter ? { filter: canvasFilter(filter) } : undefined}
        />
        <Accessories image={image} rect={rect} />
      </g>
    </g>
  );
}
