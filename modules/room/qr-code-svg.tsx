"use client";

import * as React from "react";
import { cn } from "@/core/ui";
import { encodeQrMatrix, qrMatrixToSvgPath } from "./qr-code";

export type RoomQrCodeProps = {
  value: string;
  label?: string;
  quietZone?: number;
  className?: string;
};

/**
 * Crisp inline SVG QR code rendered with semantic foreground/paper tokens (no hardcoded hex).
 * Keeps dark modules on a light paper plate in both light and dark modes for reliable phone scanning.
 */
export function RoomQrCode({
  value,
  label = "Mã QR mời vào room",
  quietZone = 4,
  className,
}: RoomQrCodeProps) {
  const { viewBoxSize, pathData } = React.useMemo(() => {
    const matrix = encodeQrMatrix(value);
    return {
      viewBoxSize: matrix.size + quietZone * 2,
      pathData: qrMatrixToSvgPath(matrix, quietZone),
    };
  }, [quietZone, value]);

  return (
    <div
      data-slot="room-qr-frame"
      className={cn(
        "inline-flex items-center justify-center rounded-xl border border-border bg-card p-3 text-foreground shadow-xs dark:bg-foreground dark:text-background",
        className,
      )}
    >
      <svg
        data-slot="room-qr-svg"
        role="img"
        aria-label={label}
        viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
        className="size-48 max-w-full sm:size-52"
        shapeRendering="crispEdges"
      >
        <path d={pathData} fill="currentColor" />
      </svg>
    </div>
  );
}
