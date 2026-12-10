"use client";

import type * as React from "react";

/** Its buttons: on a phone the words go under the picture. */
export const ROOM_BAR_BUTTON = "flex-col gap-0.5 px-1.5 sm:flex-row sm:gap-2 sm:px-3.5";
export const ROOM_BAR_LABEL = "text-[0.6875rem] leading-none sm:text-sm";

export type RoomBarProps = {
  title: React.ReactNode;
  /** A small line under the title. */
  detail?: React.ReactNode;
  /** Buttons on the right. */
  children?: React.ReactNode;
};

/** On top of the lobby and the booth, in place of the app's own header. */
export function RoomBar({ title, detail, children }: RoomBarProps) {
  return (
    <div data-slot="room-bar" className="flex items-center gap-2">
      <div className="min-w-0 flex-1">
        {title}
        {detail ? (
          <div className="flex items-center gap-x-2 text-xs text-muted-foreground">{detail}</div>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">{children}</div>
    </div>
  );
}
