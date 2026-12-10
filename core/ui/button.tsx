import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "./utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-semibold transition active:scale-95 motion-reduce:active:scale-100 outline-none select-none cursor-pointer disabled:pointer-events-none disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        secondary:
          "border border-border bg-secondary text-secondary-foreground hover:bg-accent hover:text-accent-foreground",
        outline:
          "border border-border bg-card text-card-foreground hover:bg-secondary hover:text-secondary-foreground",
        ghost: "text-foreground hover:bg-secondary hover:text-secondary-foreground",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90 focus-visible:ring-destructive",
        link: "text-foreground underline-offset-4 hover:underline",
        // Rounded primary CTA action supporting an optional leading icon badge.
        pill: "rounded-full bg-primary text-primary-foreground font-display hover:bg-primary/90",
      },
      size: {
        // Keep >= 44px touch targets on mobile and allow tighter density on sm+ screens.
        sm: "min-h-11 sm:min-h-9 px-3.5 text-sm",
        default: "min-h-11 px-5 py-2.5 text-sm",
        lg: "min-h-12 px-6 py-3 font-display text-base tracking-wide",
        icon: "size-11 shrink-0 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    // Optional circular badge rendered before the label, designed for the pill variant.
    iconBadge?: React.ReactNode;
  };

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  iconBadge,
  type = "button",
  children,
  ...props
}: ButtonProps) {
  if (asChild) {
    return (
      <Slot
        data-slot="button"
        data-variant={variant}
        data-size={size}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      >
        {children}
      </Slot>
    );
  }

  return (
    <button
      data-slot="button"
      data-variant={variant}
      data-size={size}
      type={type}
      className={cn(
        buttonVariants({ variant, size }),
        iconBadge && variant === "pill" && "pl-2 pr-5",
        className,
      )}
      {...props}
    >
      {iconBadge ? (
        <span
          data-slot="button-icon-badge"
          aria-hidden="true"
          className={cn(
            "inline-flex size-7 shrink-0 items-center justify-center rounded-full",
            variant === "pill" || variant === "default"
              ? "bg-primary-foreground/15 text-primary-foreground"
              : "bg-secondary text-secondary-foreground",
          )}
        >
          {iconBadge}
        </span>
      ) : null}
      {children}
    </button>
  );
}

export { Button, buttonVariants };
