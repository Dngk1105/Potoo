import { cn } from "./utils";

export type ProgressPillProps = {
  /** How many are done (mint). */
  done: number;
  total: number;
  /** The one under way (coral), if any. */
  now?: number;
  /** What it says after the dots, such as "1/3 READY" or "Round 1/2". */
  label: string;
  className?: string;
};

/** A row of dots and a short count: how far a group or a session has got. */
export function ProgressPill({ done, total, now, label, className }: ProgressPillProps) {
  return (
    <span
      data-slot="progress-pill"
      className={cn(
        "inline-flex shrink-0 items-center gap-2 rounded-full border-2 border-border-control bg-secondary px-3.5 py-1.5 text-[13px] font-extrabold whitespace-nowrap text-foreground tabular-nums",
        className,
      )}
    >
      <span aria-hidden="true" className="inline-flex items-center gap-1.5">
        {Array.from({ length: total }, (_, index) => (
          <span
            key={index}
            className={cn(
              "size-2.5 rounded-full bg-border-control transition-transform",
              index < done && "scale-110 bg-mint",
              index === now && "scale-125 bg-primary",
            )}
          />
        ))}
      </span>
      {label}
    </span>
  );
}
