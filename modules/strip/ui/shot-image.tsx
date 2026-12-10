import * as React from "react";
import { canvasFilter } from "../logic/filter";
import type { DrawImage } from "../logic/render";
import { placeAccessory, placeShot, type Box } from "../logic/shot";

function Accessories({ image, rect }: { image: DrawImage; rect: Box }) {
  const { face } = image;
  if (!face) return null;
  return image.accessories.map((accessory) => {
    const { x, y, size, rotation } = placeAccessory(rect, face, accessory);
    return (
      <image
        key={accessory.id}
        data-slot="strip-accessory"
        href={accessory.asset}
        x={x - size / 2}
        y={y - size / 2}
        width={size}
        height={size}
        transform={`rotate(${rotation} ${x} ${y})`}
      />
    );
  });
}

/** One shot in its slot, the way `drawStrip` draws it. */
export function ShotImage({
  image,
  href,
  clipId,
}: {
  image: DrawImage;
  href: string;
  clipId: string;
}) {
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
