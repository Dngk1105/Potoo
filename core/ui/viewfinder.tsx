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
  "left-2.5 top-2.5 border-l-[3.5px] border-t-[3.5px] rounded-tl-md",
  "right-2.5 top-2.5 border-r-[3.5px] border-t-[3.5px] rounded-tr-md",
  "left-2.5 bottom-2.5 border-l-[3.5px] border-b-[3.5px] rounded-bl-md",
  "right-2.5 bottom-2.5 border-r-[3.5px] border-b-[3.5px] rounded-br-md",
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
      <span data-slot="viewfinder-ribbon" className="pb-vf-ribbon absolute inset-x-0 top-0 h-2.5" />
      {CORNERS.map((corner) => (
        <span key={corner} className={cn("absolute size-5.5 border-primary opacity-90", corner)} />
      ))}
      <span className="absolute left-1/2 top-1 flex -translate-x-1/2 items-center gap-1 rounded-full border-2 border-primary-deep bg-primary px-2 py-px text-primary-foreground">
        <ShapeIcon shape={shape} className="size-2.5" />
        <ShapeIcon shape={shape} className="size-2 opacity-80" />
        <ShapeIcon shape={shape} className="size-2.5" />
      </span>
      {live ? (
        <span className="absolute top-3 left-9.5 flex items-center gap-1.5 rounded-full bg-toast/80 px-2.5 py-0.5 text-[11px] font-black tracking-wider text-toast-ink">
          <span className="size-[7px] animate-rec-blink rounded-full bg-destructive motion-reduce:animate-none" />
          REC
        </span>
      ) : null}
    </div>
  );
}
