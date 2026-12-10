"use client";

import * as React from "react";
import { ArrowRight, Check, Infinity as InfinityIcon, Layers, Lock, Users } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  cn,
} from "@/core/ui";
import { ROOM_MAX_SESSIONS_OPTIONS } from "./room-api";
import { FrameLayoutThumbnail } from "./strip-preview";
import {
  MAX_ROOM_PARTICIPANTS,
  ROOM_FRAME_PRESETS,
  getAllowedFramePresets,
  getRoomFramePreset,
  getRoundCountForFrame,
  isFrameAllowedForParticipantCount,
  normalizeTargetParticipantCount,
  type FrameLayoutKind,
} from "./types";

const PARTICIPANT_COUNT_CHOICES = [1, 2, 3, 4] as const;

export interface RoomConfigStepProps {
  targetParticipantCount: number;
  onChangeTargetParticipantCount: (count: number) => void;
  selectedFrameId: FrameLayoutKind;
  onSelectFrame: (frameId: FrameLayoutKind) => void;
  maxSessions: number | null;
  onChangeMaxSessions: (maxSessions: number | null) => void;
  onConfirmConfig: () => void;
  isSubmitting?: boolean;
}

/**
 * Step 01 (Host only): Configure required participant count (x = 1..4), frame preset
 * from the fixed {2, 3, 4, 6, 8} slot catalog filtered by `slot % x === 0` (when x > 1),
 * and capture session limit (unlimited or N sessions) before opening the 3-column Lobby.
 * Intentionally contains no room sharing controls (PIN/QR/link appear only in Lobby).
 */
export function RoomConfigStep({
  targetParticipantCount,
  onChangeTargetParticipantCount,
  selectedFrameId,
  onSelectFrame,
  maxSessions,
  onChangeMaxSessions,
  onConfirmConfig,
  isSubmitting = false,
}: RoomConfigStepProps) {
  const effectiveCount = normalizeTargetParticipantCount(targetParticipantCount, 2);
  const selectedPreset = getRoomFramePreset(selectedFrameId);
  const selectedAllowed = isFrameAllowedForParticipantCount(
    selectedPreset.manifest.slots.length,
    effectiveCount,
  );
  const allowedPresets = getAllowedFramePresets(effectiveCount);
  const effectivePreset = selectedAllowed ? selectedPreset : (allowedPresets[0] ?? selectedPreset);
  const fixedRoundCount = getRoundCountForFrame(effectivePreset);
  const isLimitedMode = maxSessions !== null;
  const [customSessionDraft, setCustomSessionDraft] = React.useState<string | null>(null);
  const customSessionInputValue =
    customSessionDraft ?? (maxSessions !== null ? String(maxSessions) : "");

  const handleCustomSessionInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    const raw = event.target.value;
    setCustomSessionDraft(raw);
    const trimmed = raw.trim();
    if (!trimmed) return;
    const parsed = Number.parseInt(trimmed, 10);
    if (Number.isFinite(parsed) && parsed >= 1) {
      onChangeMaxSessions(Math.min(20, parsed));
    }
  };

  const handleCustomSessionBlur = () => {
    setCustomSessionDraft(null);
  };

  return (
    <section data-slot="room-step-config" className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <div className="space-y-1.5">
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Cấu hình phòng chụp
        </h1>
        <p className="text-sm text-muted-foreground">
          Chọn số người bắt buộc, khung ảnh và giới hạn số phiên. Mã PIN và QR mời bạn bè sẽ hiển
          thị ngay ở bước Lobby sau khi xác nhận.
        </p>
      </div>

      {/* 1. Target participant count x (1..4) */}
      <Card data-slot="config-participants-card">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Users className="size-4 text-foreground" aria-hidden="true" />
              <span>Số người bắt buộc</span>
            </CardTitle>
            <Badge variant="secondary" data-slot="config-target-count-badge">
              {effectiveCount}/{MAX_ROOM_PARTICIPANTS} người
            </Badge>
          </div>
          <CardDescription>
            Lobby chỉ mở nút Bắt đầu chụp khi có đủ đúng {effectiveCount} người và tất cả đã bấm Sẵn
            sàng.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <div
            role="group"
            aria-label="Chọn số người bắt buộc trong phòng"
            data-slot="config-participant-count-group"
            className="grid grid-cols-2 gap-3 sm:grid-cols-4"
          >
            {PARTICIPANT_COUNT_CHOICES.map((count) => {
              const active = effectiveCount === count;
              const allowedSlotLabels = getAllowedFramePresets(count)
                .map((p) => p.manifest.slots.length)
                .join(", ");

              return (
                <button
                  key={count}
                  type="button"
                  aria-pressed={active}
                  data-slot="config-participant-count-option"
                  data-count={count}
                  data-selected={active ? "true" : "false"}
                  onClick={() => onChangeTargetParticipantCount(count)}
                  className={cn(
                    "flex min-h-14 cursor-pointer flex-col items-start justify-between gap-1 rounded-lg border px-4 py-3 text-left transition-colors outline-none",
                    "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                    active
                      ? "border-2 border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-foreground hover:border-foreground/40 hover:bg-secondary/50",
                  )}
                >
                  <span className="font-display text-base font-bold">{count} người</span>
                  <span
                    className={cn(
                      "text-xs",
                      active ? "text-primary-foreground/85" : "text-muted-foreground",
                    )}
                  >
                    Frame: {allowedSlotLabels} slot
                  </span>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* 2. Frame selection (2, 3, 4, 6, 8 slots filtered by slot % x === 0 when x > 1) */}
      <Card data-slot="config-frame-card">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Layers className="size-4 text-foreground" aria-hidden="true" />
              <span>Khung ảnh ({allowedPresets.length}/5 mẫu hợp lệ)</span>
            </CardTitle>
            <Badge variant="default" data-slot="config-fixed-rounds-badge">
              {fixedRoundCount} round (= {fixedRoundCount} slot)
            </Badge>
          </div>
          <CardDescription>
            {effectiveCount === 1
              ? "Phòng 1 người chọn được cả 5 mẫu frame (2, 3, 4, 6, 8 slot)."
              : `Phòng ${effectiveCount} người chỉ chọn được frame có số slot chia hết cho ${effectiveCount} (slot % ${effectiveCount} === 0).`}
          </CardDescription>
        </CardHeader>

        <CardContent>
          <div
            data-slot="config-frame-grid"
            data-participant-count={effectiveCount}
            className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5"
          >
            {ROOM_FRAME_PRESETS.map((preset) => {
              const slotCount = preset.manifest.slots.length;
              const allowed = isFrameAllowedForParticipantCount(slotCount, effectiveCount);
              const selected = preset.id === effectivePreset.id && allowed;

              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={!allowed}
                  aria-disabled={!allowed}
                  aria-pressed={selected}
                  data-slot="config-frame-option"
                  data-frame-id={preset.id}
                  data-slot-count={slotCount}
                  data-allowed={allowed ? "true" : "false"}
                  data-selected={selected ? "true" : "false"}
                  onClick={() => {
                    if (!allowed) return;
                    onSelectFrame(preset.id);
                  }}
                  className={cn(
                    "group relative flex min-h-11 w-full cursor-pointer flex-col justify-between gap-3 rounded-lg border p-3.5 text-left transition-colors outline-none",
                    "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                    "disabled:cursor-not-allowed disabled:opacity-45",
                    selected
                      ? "border-2 border-primary bg-card text-card-foreground"
                      : "border-border bg-background text-foreground hover:border-foreground/40 hover:bg-secondary/40",
                  )}
                >
                  <div className="flex w-full items-start justify-between gap-2">
                    <div>
                      <p className="font-display text-base font-bold text-foreground">
                        {preset.label}
                      </p>
                      <p className="text-xs text-muted-foreground">{preset.aspectHint}</p>
                    </div>
                    {selected ? (
                      <span
                        aria-hidden="true"
                        className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
                      >
                        <Check className="size-3.5" />
                      </span>
                    ) : (
                      <Badge variant={allowed ? "outline" : "secondary"}>{slotCount} slot</Badge>
                    )}
                  </div>

                  <div className="flex flex-1 items-center justify-center py-1.5">
                    <FrameLayoutThumbnail preset={preset} selected={selected} />
                  </div>

                  {allowed ? (
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {preset.description}
                    </p>
                  ) : (
                    <p
                      data-slot="config-frame-disallowed-reason"
                      className="rounded-md bg-secondary px-2 py-1 text-xs font-medium text-muted-foreground"
                    >
                      {slotCount} không chia hết cho {effectiveCount} người
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* 3. Session limit */}
      <Card data-slot="config-sessions-card">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <InfinityIcon className="size-4 text-foreground" aria-hidden="true" />
              <span>Giới hạn số phiên chụp</span>
            </CardTitle>
            <Badge variant="outline" data-slot="config-session-limit-badge">
              {maxSessions === null ? "Không giới hạn" : `Giới hạn ${maxSessions} phiên`}
            </Badge>
          </div>
          <CardDescription>
            Mỗi phiên tạo ra 1 strip hoàn chỉnh. Chọn Không giới hạn hoặc đặt tối đa N phiên.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <div
            role="group"
            aria-label="Chọn giới hạn số phiên chụp"
            data-slot="config-max-sessions-group"
            className="flex flex-wrap items-center gap-2"
          >
            {ROOM_MAX_SESSIONS_OPTIONS.map((option) => {
              const active = maxSessions === option.value;
              return (
                <Button
                  key={option.label}
                  type="button"
                  size="sm"
                  variant={active ? "default" : "outline"}
                  aria-pressed={active}
                  data-slot="config-max-session-option"
                  data-max-sessions={option.value === null ? "unlimited" : String(option.value)}
                  onClick={() => {
                    setCustomSessionDraft(null);
                    onChangeMaxSessions(option.value);
                  }}
                >
                  {option.label}
                </Button>
              );
            })}
          </div>

          {isLimitedMode ? (
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-secondary/50 px-3.5 py-2.5">
              <label
                htmlFor="config-custom-max-sessions"
                className="text-sm font-medium text-foreground"
              >
                Hoặc nhập số phiên (1–20):
              </label>
              <Input
                id="config-custom-max-sessions"
                type="number"
                min={1}
                max={20}
                value={customSessionInputValue}
                onChange={handleCustomSessionInput}
                onBlur={handleCustomSessionBlur}
                data-slot="config-custom-max-sessions-input"
                className="w-24"
              />
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Confirm & lock footer card */}
      <Card data-slot="config-confirm-card">
        <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="default">{effectiveCount} người</Badge>
              <Badge variant="secondary">
                {effectivePreset.label} · {fixedRoundCount} round
              </Badge>
              <Badge variant="outline">
                {maxSessions === null ? "Không giới hạn phiên" : `Tối đa ${maxSessions} phiên`}
              </Badge>
            </div>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Lock className="size-3.5 shrink-0" aria-hidden="true" />
              <span>
                Sau khi xác nhận sang Lobby, luồng đi một chiều và không quay lại bước Cấu hình.
              </span>
            </p>
          </div>

          <Button
            type="button"
            variant="default"
            size="lg"
            disabled={isSubmitting}
            data-slot="config-confirm-button"
            onClick={onConfirmConfig}
            className="w-full shrink-0 sm:w-auto"
          >
            <span>Xác nhận cấu hình &amp; Mở Lobby</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        </CardContent>
      </Card>
    </section>
  );
}
