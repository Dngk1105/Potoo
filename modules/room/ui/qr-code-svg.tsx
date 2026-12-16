"use client";

import { useTranslations } from "next-intl";
import * as React from "react";
import { cn } from "@/core/ui";
import { encodeQrMatrix, qrMatrixToSvgPath } from "../logic/qr-code";

export const MIN_QR_QUIET_ZONE = 4;

export type RoomQrCodeProps = {
  value: string;
  label?: string;
  quietZone?: number;
  className?: string;
};

/**
 * High-contrast inline SVG QR code rendered with fixed white surface (`bg-qr-surface` = #FFFFFF)
 * and pure black modules (`text-qr-ink` = #000000) plus a >=4-module quiet zone in both Light and Dark modes
 * so phone cameras scan invite links reliably.
 */
export function RoomQrCode({
  value,
  label,
  quietZone = MIN_QR_QUIET_ZONE,
  className,
}: RoomQrCodeProps) {
  const t = useTranslations("room.qrCode");
  const safeQuietZone = Math.max(MIN_QR_QUIET_ZONE, Math.floor(quietZone));

  const { viewBoxSize, pathData } = React.useMemo(() => {
    const matrix = encodeQrMatrix(value);
    return {
      viewBoxSize: matrix.size + safeQuietZone * 2,
      pathData: qrMatrixToSvgPath(matrix, safeQuietZone),
    };
  }, [safeQuietZone, value]);

  return (
    <div
      data-slot="room-qr-frame"
      data-quiet-zone={safeQuietZone}
      className={cn(
        "inline-flex items-center justify-center rounded-xl border border-border bg-qr-surface p-4 text-qr-ink shadow-xs",
        className,
      )}
    >
      <svg
        data-slot="room-qr-svg"
        role="img"
        aria-label={label ?? t("label")}
        viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
        className="size-52 max-w-full sm:size-56"
        shapeRendering="crispEdges"
      >
        <rect
          data-slot="room-qr-surface"
          x="0"
          y="0"
          width={viewBoxSize}
          height={viewBoxSize}
          className="fill-qr-surface"
        />
        <path d={pathData} fill="currentColor" />
      </svg>
    </div>
  );
}
