"use client";

import type * as React from "react";
import { cn } from "@/core/ui";

/** Its buttons: labelled pills, each one a full touch target. */
export const ROOM_BAR_BUTTON = "min-h-11 shrink-0 gap-2 rounded-full px-3.5";
export const ROOM_BAR_LABEL = "text-sm";

export type RoomBarProps = {
  title: React.ReactNode;
  /** A small line under the title. */
  detail?: React.ReactNode;
  /** Buttons on the right. */
  children?: React.ReactNode;
  /** Kept in the title row on a phone, while `children` slide in a second row. */
  trailing?: React.ReactNode;
};

/** On top of the lobby and the booth, in place of the app's own header. */
export function RoomBar({ title, detail, children, trailing }: RoomBarProps) {
  return (
    <div
      data-slot="room-bar"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border-2 border-border-control bg-card px-3 py-2 sm:flex-nowrap sm:px-4"
    >
      <div className="order-1 min-w-0 flex-1">
        {title}
        {detail ? (
          <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            {detail}
          </div>
        ) : null}
      </div>
      <div
        className={cn(
          "flex items-center gap-1 sm:shrink-0",
          trailing
            ? "scroll-row order-3 w-full py-1 sm:order-2 sm:w-auto sm:overflow-visible sm:py-0"
            : "order-2 shrink-0",
        )}
      >
        {children}
      </div>
      {trailing ? <div className="order-2 shrink-0 sm:order-3">{trailing}</div> : null}
    </div>
  );
}
