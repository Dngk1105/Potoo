import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "./utils";

const cardVariants = cva("rounded-xl border-2 border-border bg-card text-card-foreground", {
  variants: {
    variant: {
      default: "ledge pb-static-card cursor-default",
      elevated: "ledge pb-static-card cursor-default",
      // A pickable option: flat until chosen, then coral with a ledge. Pair with aria-pressed.
      interactive:
        "pb-interactive-card cursor-pointer border-border-control bg-secondary aria-pressed:ledge aria-pressed:ledge-primary aria-pressed:border-primary aria-pressed:bg-accent",
      // Framed container tailored for photobooth shots, strips, and frame previews.
      photoFrame:
        "pb-static-card cursor-default border-4 border-card bg-card p-3 ring-1 ring-border",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});

export type CardProps = React.ComponentProps<"div"> & VariantProps<typeof cardVariants>;

function Card({ className, variant = "default", ...props }: CardProps) {
  const interactive = variant === "interactive";
  return (
    <div
      data-slot="card"
      data-variant={variant}
      data-interactive-surface={interactive ? "" : undefined}
      data-static-surface={interactive ? undefined : ""}
      className={cn(cardVariants({ variant }), className)}
      {...props}
    />
  );
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn("flex flex-col gap-1.5 p-6", className)}
      {...props}
    />
  );
}

/** `as`: the heading level that fits the page it is on. */
function CardTitle({
  as: Heading = "h3",
  className,
  ...props
}: React.ComponentProps<"h3"> & { as?: "h1" | "h2" | "h3" }) {
  return (
    <Heading
      data-slot="card-title"
      className={cn("font-display text-xl leading-tight font-extrabold", className)}
      {...props}
    />
  );
}

function CardDescription({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="card-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-action" className={cn("ml-auto shrink-0", className)} {...props} />;
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-content" className={cn("px-6 pb-6", className)} {...props} />;
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn("flex items-center gap-2 px-6 pt-0 pb-6", className)}
      {...props}
    />
  );
}

export {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  cardVariants,
};
