import { cn } from "./utils";

/** Three breathing dots: a seat is ready for someone. Still at the partial and lite FX levels. */
export function SeatDots({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" data-slot="seat-dots" className={cn("flex gap-1.5", className)}>
      {[0, 1, 2].map((dot) => (
        <span
          key={dot}
          style={{ animationDelay: `${dot * 240}ms` }}
          className="size-2.5 animate-seat-pulse rounded-full bg-muted-foreground motion-reduce:animate-none"
        />
      ))}
    </span>
  );
}
