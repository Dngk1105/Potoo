import { cn } from "./utils";

/**
 * Four seats: the taken ones mint, the free ones breathing. The breathing stops at the partial
 * and lite FX levels.
 */
export function SeatDots({ taken = 1, className }: { taken?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      data-slot="seat-dots"
      className={cn("inline-flex items-center gap-1.5", className)}
    >
      {[0, 1, 2, 3].map((seat) => (
        <span
          key={seat}
          style={seat < taken ? undefined : { animationDelay: `${(seat - taken) * 260}ms` }}
          className={cn(
            "size-2.5 rounded-full border-2",
            seat < taken
              ? "border-mint bg-mint"
              : "animate-seat-pulse border-border-control motion-reduce:animate-none",
          )}
        />
      ))}
    </span>
  );
}
