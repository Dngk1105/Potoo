import * as React from "react";
import { cn } from "./utils";

export type EmptyStateTone = "default" | "muted" | "destructive";

const TONE_SURFACE: Record<EmptyStateTone, string> = {
  default: "border-border bg-card text-card-foreground",
  muted: "border-dashed border-border bg-muted/40 text-foreground",
  destructive: "border-destructive/30 bg-card text-card-foreground",
};

export interface EmptyStateProps extends Omit<React.ComponentProps<"div">, "title"> {
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  tone?: EmptyStateTone;
  compact?: boolean;
  // Heading level lets pages render an h1 while embedded panels keep h2/h3.
  headingAs?: "h1" | "h2" | "h3";
}

function EmptyState({
  icon,
  badge,
  title,
  description,
  action,
  tone = "default",
  compact = false,
  headingAs = "h2",
  className,
  children,
  ...props
}: EmptyStateProps) {
  const Heading = headingAs;

  return (
    <div
      data-slot="empty-state"
      data-tone={tone}
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border text-center",
        compact ? "gap-3 px-5 py-7" : "gap-4 px-6 py-10 sm:px-8 sm:py-12",
        TONE_SURFACE[tone],
        className,
      )}
      {...props}
    >
      {icon ? (
        <div
          data-slot="empty-state-icon"
          aria-hidden="true"
          className={cn(
            "inline-flex size-14 shrink-0 items-center justify-center rounded-xl border",
            tone === "destructive"
              ? "border-destructive/30 bg-destructive/10 text-destructive"
              : "border-border bg-secondary text-secondary-foreground",
          )}
        >
          {icon}
        </div>
      ) : null}

      <div className="flex max-w-md flex-col items-center gap-2">
        {badge ? <div data-slot="empty-state-badge">{badge}</div> : null}

        <Heading
          data-slot="empty-state-title"
          className={cn(
            "font-display font-bold text-foreground",
            compact ? "text-lg" : "text-xl sm:text-2xl",
          )}
        >
          {title}
        </Heading>

        {description ? (
          <p
            data-slot="empty-state-description"
            className="text-sm leading-relaxed text-muted-foreground"
          >
            {description}
          </p>
        ) : null}
      </div>

      {children ? <div className="w-full max-w-md">{children}</div> : null}

      {action ? (
        <div
          data-slot="empty-state-action"
          className="flex flex-wrap items-center justify-center gap-2.5 pt-1"
        >
          {action}
        </div>
      ) : null}
    </div>
  );
}

export { EmptyState };
