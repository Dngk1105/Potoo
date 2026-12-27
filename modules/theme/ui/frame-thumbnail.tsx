import type { FrameManifest } from "@/core/contracts";
import { cn } from "@/core/ui";

export type FrameThumbnailProps = {
  manifest: FrameManifest;
  /** Address of the frame's picture, if it has one. */
  overlayUrl?: string | null;
  className?: string;
};

/** The frame's shape with its slots, drawn from the manifest. */
export function FrameThumbnail({ manifest, overlayUrl, className }: FrameThumbnailProps) {
  const { width, height, slots } = manifest;
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      className={cn("rounded-sm border border-border bg-card", className)}
    >
      {slots.map((slot) => (
        <rect
          key={`${slot.x}-${slot.y}`}
          x={slot.x}
          y={slot.y}
          width={slot.width}
          height={slot.height}
          rx={slot.radius}
          className="fill-muted-foreground/30"
        />
      ))}
      {overlayUrl ? <image href={overlayUrl} width={width} height={height} /> : null}
    </svg>
  );
}
