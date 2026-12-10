"use client";

import * as React from "react";
import { Camera, Check, Sparkles } from "lucide-react";
import { Badge, Card, cn } from "@/core/ui";
import type { BoothEffectId, CapturedShot, FrameLayoutKind, RoomFramePreset } from "./types";

function getGridClass(layout: FrameLayoutKind): string {
  switch (layout) {
    case "slots-4":
    case "slots-6":
    case "slots-8":
      return "grid grid-cols-2 gap-2";
    case "slots-2":
      return "flex flex-col gap-2.5";
    case "slots-3":
    default:
      return "flex flex-col gap-2";
  }
}

function getSlotAspectClass(layout: FrameLayoutKind): string {
  switch (layout) {
    case "slots-4":
      return "aspect-4/5";
    case "slots-6":
    case "slots-8":
      return "aspect-4/3";
    case "slots-2":
    case "slots-3":
    default:
      return "aspect-4/3";
  }
}

function getEffectFilterClass(effectId: BoothEffectId): string {
  if (effectId === "bw") {
    return "grayscale contrast-110";
  }
  return "";
}

function getShotGridColsClass(cols: number): string {
  switch (cols) {
    case 4:
      return "grid-cols-4";
    case 3:
      return "grid-cols-3";
    case 2:
      return "grid-cols-2";
    default:
      return "grid-cols-1";
  }
}

function getShotGridRowsClass(rows: number): string {
  return rows >= 2 ? "grid-rows-2" : "grid-rows-1";
}

export interface FrameLayoutThumbnailProps {
  preset: RoomFramePreset;
  selected?: boolean;
  compact?: boolean;
  className?: string;
}

/** Miniature wireframe preview of a frame layout inside selection cards. */
export function FrameLayoutThumbnail({
  preset,
  selected = false,
  compact = false,
  className,
}: FrameLayoutThumbnailProps) {
  const slotCount = preset.manifest.slots.length;
  const isGrid = preset.id === "slots-4" || preset.id === "slots-6" || preset.id === "slots-8";

  const slotHeightClass =
    preset.id === "slots-2"
      ? compact
        ? "h-5"
        : "h-10"
      : preset.id === "slots-3"
        ? compact
          ? "h-3.5"
          : "h-6"
        : preset.id === "slots-4"
          ? compact
            ? "aspect-square"
            : "h-8"
          : preset.id === "slots-6"
            ? compact
              ? "h-3"
              : "h-5"
            : compact
              ? "h-2.5"
              : "h-4";

  return (
    <div
      data-slot="frame-layout-thumbnail"
      data-layout={preset.id}
      className={cn(
        "mx-auto flex flex-col justify-between rounded-md border bg-card p-2 transition-colors",
        selected ? "border-primary bg-card" : "border-border bg-card",
        compact ? "w-16" : isGrid ? "w-28" : "w-24",
        className,
      )}
    >
      <div className={cn(isGrid ? "grid grid-cols-2 gap-1" : "flex flex-col gap-1")}>
        {Array.from({ length: slotCount }).map((_, index) => (
          <div
            key={`${preset.id}-thumb-${index}`}
            className={cn(
              "rounded-sm border transition-colors",
              selected ? "border-primary/50 bg-primary/10" : "border-border bg-secondary",
              slotHeightClass,
            )}
          />
        ))}
      </div>
      {!compact ? (
        <div className="mt-1.5 flex items-center justify-between border-t border-border pt-1">
          <span className="h-1 w-8 rounded-full bg-border" />
          <span className="font-sans text-xs leading-none font-medium tracking-wider text-muted-foreground uppercase">
            potoo
          </span>
        </div>
      ) : null}
    </div>
  );
}

export interface StripPreviewProps {
  preset: RoomFramePreset;
  shots: readonly CapturedShot[];
  effectId: BoothEffectId;
  slotAssignments?: readonly (string | null)[];
  roomCode?: string | null;
  caption?: string;
  size?: "compact" | "full";
  activeSlotIndex?: number | null;
  className?: string;
}

/** Realtime strip preview shared by Step 03 (booth) and Step 04 (result). */
export function StripPreview({
  preset,
  shots,
  effectId,
  slotAssignments,
  roomCode,
  caption = "Phô tô bút",
  size = "compact",
  activeSlotIndex = null,
  className,
}: StripPreviewProps) {
  const totalSlots = preset.manifest.slots.length;
  const filledCount = Math.min(shots.length, totalSlots);

  return (
    <Card
      variant="photoFrame"
      data-slot="strip-preview"
      data-frame-id={preset.id}
      data-effect-id={effectId}
      className={cn("w-full", size === "full" ? "max-w-sm" : "max-w-xs", className)}
    >
      <div className="space-y-2.5 rounded-md border border-border bg-card p-2.5 sm:p-3">
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="font-display font-semibold text-foreground">{preset.label}</span>
          <Badge variant={filledCount === totalSlots ? "default" : "outline"}>
            {filledCount}/{totalSlots} shot
          </Badge>
        </div>

        <div className={getGridClass(preset.id)}>
          {preset.manifest.slots.map((slot, index) => {
            const shot = shots[index];
            const isActiveTarget = activeSlotIndex === index && !shot;
            const slotEffect = shot?.effectId ?? effectId;
            const slotOwner = shot?.ownerIdentity ?? slotAssignments?.[index] ?? null;

            return (
              <div
                key={`${preset.id}-slot-${slot.x}-${slot.y}-${index}`}
                data-slot="strip-preview-slot"
                data-slot-index={index}
                data-owner-identity={slotOwner ?? ""}
                data-filled={shot ? "true" : "false"}
                className={cn(
                  "relative flex items-center justify-center overflow-hidden rounded-md border transition-colors",
                  getSlotAspectClass(preset.id),
                  shot
                    ? "border-border bg-secondary"
                    : isActiveTarget
                      ? "border-primary border-dashed bg-secondary"
                      : "border-dashed border-border bg-muted/60",
                )}
              >
                {shot ? (
                  shot.dataUrl ? (
                    <>
                      {/* Using a plain <img> for client-side canvas data URLs. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={shot.dataUrl}
                        alt={slotOwner ? `Slot ${index + 1} · ${slotOwner}` : `Shot ${index + 1}`}
                        className={cn(
                          "h-full w-full object-cover",
                          getEffectFilterClass(slotEffect),
                        )}
                      />
                      {slotOwner ? (
                        <span
                          data-slot="strip-slot-owner-badge"
                          className="pointer-events-none absolute bottom-1.5 left-1.5 max-w-5/6 truncate rounded-sm border border-border bg-card/90 px-1.5 py-0.5 text-xs font-medium text-foreground shadow-xs"
                        >
                          {slotOwner}
                        </span>
                      ) : null}
                    </>
                  ) : shot.tiles && shot.tiles.length > 1 ? (
                    <div
                      data-slot="strip-shot-composite-grid"
                      className={cn(
                        "grid h-full w-full gap-px bg-border",
                        getShotGridColsClass(shot.gridCols ?? 2),
                        getShotGridRowsClass(shot.gridRows ?? 1),
                        getEffectFilterClass(slotEffect),
                      )}
                    >
                      {shot.tiles.map((tile) => (
                        <div
                          key={`${shot.id}-${tile.identity}`}
                          data-slot="strip-shot-tile"
                          data-identity={tile.identity}
                          data-camera-state={tile.cameraActive ? "on" : "off"}
                          className={cn(
                            "flex items-center justify-center overflow-hidden bg-secondary px-1 text-center text-xs font-medium text-secondary-foreground",
                            tile.rowSpan === 2 && "row-span-2",
                          )}
                        >
                          <span className="truncate">{tile.identity}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div
                      className={cn(
                        "flex h-full w-full flex-col items-center justify-center gap-1 bg-secondary/60 px-2 text-center text-secondary-foreground",
                        getEffectFilterClass(slotEffect),
                      )}
                    >
                      <span className="inline-flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground">
                        <Check className="size-3.5" aria-hidden="true" />
                      </span>
                      <span className="font-display text-xs font-semibold">
                        {slotOwner ? `Slot ${index + 1} · ${slotOwner}` : `Shot #${shot.round}`}
                      </span>
                      <span className="text-xs text-muted-foreground">{shot.capturedAt}</span>
                    </div>
                  )
                ) : (
                  <div className="flex flex-col items-center justify-center gap-1 px-2 text-center text-muted-foreground">
                    <Camera className="size-4 opacity-60" aria-hidden="true" />
                    <span className="text-xs font-medium">Slot {index + 1}</span>
                    {slotOwner ? (
                      <span
                        data-slot="strip-slot-assignee"
                        className="max-w-full truncate text-xs text-foreground"
                      >
                        {slotOwner}
                      </span>
                    ) : null}
                  </div>
                )}

                {shot && slotEffect === "merge" ? (
                  <span className="absolute right-1.5 bottom-1.5 inline-flex items-center gap-1 rounded-full bg-card/90 px-1.5 py-0.5 text-xs font-medium text-foreground shadow-xs">
                    <Sparkles className="size-3 text-primary" aria-hidden="true" />
                    Merge
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-border pt-2">
          <span className="font-display text-sm font-semibold text-foreground">{caption}</span>
          {roomCode ? (
            <span className="font-mono text-xs text-muted-foreground">{roomCode}</span>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
