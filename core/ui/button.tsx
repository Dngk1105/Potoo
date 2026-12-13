import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "./utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg border-2 border-transparent font-display font-extrabold transition-colors outline-none select-none cursor-pointer disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "sheen lip lip-primary border-primary-deep bg-primary text-primary-foreground",
        mint: "sheen lip lip-mint border-mint-deep bg-mint text-on-mint",
        secondary:
          "lip border-border-control bg-card text-foreground hover:border-border-deep active:bg-secondary",
        outline:
          "lip border-border-control bg-card text-foreground hover:border-border-deep active:bg-secondary",
        ghost: "text-foreground hover:bg-accent hover:text-accent-foreground active:bg-accent",
        destructive:
          "lip lip-destructive border-destructive bg-destructive text-destructive-foreground",
        // Close room, delete: red edge on a soft surface, quieter than a solid red slab.
        "danger-soft": "lip lip-destructive border-destructive bg-accent text-accent-foreground",
        link: "font-sans font-bold text-foreground underline-offset-4 hover:underline",
        // Rounded primary CTA action supporting an optional leading icon badge.
        pill: "sheen lip lip-primary rounded-full border-primary-deep bg-primary text-primary-foreground",
      },
      size: {
        // Keep >= 44px touch targets on mobile and allow tighter density on sm+ screens.
        sm: "min-h-11 sm:min-h-9 px-3.5 text-sm",
        default: "min-h-11 px-5 py-2.5 text-sm",
        lg: "min-h-12 px-6 py-3 text-base",
        icon: "size-11 shrink-0 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

type ButtonVariant = NonNullable<VariantProps<typeof buttonVariants>["variant"]>;

// How loud the click celebration is; read by `ClickBurst`.
const BURST: Record<ButtonVariant, string> = {
  default: "mega",
  mint: "mega",
  pill: "mega",
  secondary: "tap",
  outline: "tap",
  ghost: "tap",
  link: "tap",
  destructive: "danger",
  "danger-soft": "danger",
};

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
  const isMagnetic = variant === "default" || variant === "mint" || variant === "pill";
  if (asChild) {
    return (
      <Slot
        data-slot="button"
        data-variant={variant}
        data-size={size}
        data-burst={BURST[variant ?? "default"]}
        data-magnetic={isMagnetic ? "true" : undefined}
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
      data-burst={BURST[variant ?? "default"]}
      data-magnetic={isMagnetic ? "true" : undefined}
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
            variant === "pill" || variant === "default" || variant === "mint"
              ? "bg-current/15"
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
