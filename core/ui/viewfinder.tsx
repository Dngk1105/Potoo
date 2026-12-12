import type { FxShape } from "@/core/fx";
import { FX_SHAPE_PATHS } from "./click-burst";
import { cn } from "./utils";

/** A small FX shape in the current text color. */
export function ShapeIcon({ shape, className }: { shape: FxShape; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("size-3.5 fill-current", className)}>
      <path d={FX_SHAPE_PATHS[shape]} fillRule="evenodd" />
    </svg>
  );
}

const CORNERS = [
  "left-1.5 top-1.5 border-l-4 border-t-4 rounded-tl-xl",
  "right-1.5 top-1.5 border-r-4 border-t-4 rounded-tr-xl",
  "left-1.5 bottom-1.5 border-l-4 border-b-4 rounded-bl-xl",
  "right-1.5 bottom-1.5 border-r-4 border-b-4 rounded-br-xl",
] as const;

export type ViewfinderProps = {
  /** The room theme's first shape; a plain star without a theme. */
  shape?: FxShape;
  /** The red dot blinks while the booth is running. */
  live?: boolean;
  className?: string;
};

/**
 * Decoration over a camera tile: four corner brackets, a ribbon on top with the theme's shape,
 * and a REC dot. Colors come from the theme's primary, so every booth theme looks its own.
 */
export function Viewfinder({ shape = "star", live = false, className }: ViewfinderProps) {
  return (
    <div
      aria-hidden="true"
      data-slot="viewfinder"
      className={cn("pointer-events-none absolute inset-0 z-[1]", className)}
    >
      {CORNERS.map((corner) => (
        <span key={corner} className={cn("absolute size-5 border-primary sm:size-7", corner)} />
      ))}
      <span className="absolute left-1/2 top-1.5 flex -translate-x-1/2 items-center gap-1 rounded-full border-2 border-primary-deep bg-primary px-2 py-0.5 text-primary-foreground">
        <ShapeIcon shape={shape} className="size-3" />
        <ShapeIcon shape={shape} className="size-2.5 opacity-80" />
        <ShapeIcon shape={shape} className="size-3" />
      </span>
      {live ? (
        <span className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-card/85 px-1.5 py-0.5 text-[10px] font-black tracking-wider text-foreground sm:right-4 sm:top-4">
          <span className="size-2 animate-rec-blink rounded-full bg-destructive motion-reduce:animate-none" />
          REC
        </span>
      ) : null}
    </div>
  );
}
