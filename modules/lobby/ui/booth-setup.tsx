"use client";

import * as React from "react";
import { Badge, Button, cn, toast } from "@/core/ui";
import { roomClient, useRoom } from "@/modules/room";
import { isFrameValid, MAX_ROOM_MEMBERS } from "@/modules/strip";
import { FrameThumbnail, FrameUpload, useFrames, type Frame } from "@/modules/theme";

/** How many people a frame suits, e.g. "1, 2, 4 người". */
function suits(slotCount: number): string {
  const counts = Array.from({ length: MAX_ROOM_MEMBERS }, (_, i) => i + 1);
  return `${counts.filter((n) => isFrameValid(slotCount, n, "per-person")).join(", ")} người`;
}

function FrameCard({
  frame,
  selected,
  onSelect,
}: {
  frame: Frame;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      aria-pressed={selected}
      data-slot="frame-option"
      className={cn("h-auto flex-col gap-1.5 p-3", selected && "ring-2 ring-ring")}
      onClick={onSelect}
    >
      <FrameThumbnail
        manifest={frame.manifest}
        overlayUrl={frame.overlayUrl}
        className="size-auto h-32"
      />
      <span className="font-semibold">{frame.name}</span>
      <span className="text-xs text-muted-foreground">{suits(frame.manifest.slots.length)}</span>
    </Button>
  );
}

/** The host picks what the booth is: frame and mode. Themes join in E4. */
export function BoothSetup({ onDone }: { onDone: () => void }) {
  const { info, connection } = useRoom();
  const { frames, failed, retry } = useFrames();
  const [frameId, setFrameId] = React.useState(info.frameId);
  const choices = frames?.filter(({ canChoose }) => canChoose);
  const [saving, setSaving] = React.useState(false);

  async function save() {
    if (!frameId) return;
    setSaving(true);
    const result = await roomClient.patch(info.id, { frameId, mode: "per-person" });
    if (result.ok) await connection.roomChanged();
    setSaving(false);
    if (result.ok) onDone();
    else toast({ title: result.message, variant: "destructive" });
  }

  return (
    <main
      data-slot="booth-setup"
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 py-5 sm:px-6"
    >
      <h1 className="font-display text-xl font-semibold">Chọn booth</h1>

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-medium">Kiểu chụp</h2>
        <div className="flex flex-wrap gap-2">
          <Button type="button" aria-pressed>
            Mỗi người một slot
          </Button>
          <Button type="button" variant="outline" disabled>
            Chung một slot <Badge variant="secondary">Sắp có</Badge>
          </Button>
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-medium">Frame</h2>
        {failed ? (
          <p role="alert" className="flex items-center gap-2 text-sm text-destructive">
            Chưa tải được frame.
            <Button type="button" size="sm" variant="outline" onClick={retry}>
              Thử lại
            </Button>
          </p>
        ) : null}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {choices?.map((frame) => (
            <FrameCard
              key={frame.id}
              frame={frame}
              selected={frame.id === frameId}
              onSelect={() => setFrameId(frame.id)}
            />
          ))}
        </div>
        <FrameUpload
          onUploaded={(id) => {
            retry();
            setFrameId(id);
          }}
        />
      </section>

      <div className="flex flex-wrap gap-2">
        <Button type="button" size="lg" disabled={!frameId || saving} onClick={() => void save()}>
          {saving ? "Đang lưu…" : "Xong"}
        </Button>
        {info.frameId ? (
          <Button type="button" size="lg" variant="ghost" onClick={onDone}>
            Huỷ
          </Button>
        ) : null}
      </div>
    </main>
  );
}
