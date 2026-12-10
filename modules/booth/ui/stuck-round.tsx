"use client";

import { Button, toast } from "@/core/ui";
import { useRoom } from "@/modules/room";

export type StuckRoundProps = {
  /** Whose shot is missing. */
  missing: readonly string[];
  retrying: boolean;
  onRetry: () => Promise<boolean>;
  onCancel: () => Promise<boolean>;
};

async function run(action: () => Promise<boolean>) {
  if (!(await action()))
    toast({ title: "Chưa làm được. Thử lại sau ít giây.", variant: "destructive" });
}

/** A round that did not get everyone's shot: the host decides. */
export function StuckRound({ missing, retrying, onRetry, onCancel }: StuckRoundProps) {
  const { info, isHost, online } = useRoom();
  const names = (ids: readonly string[]) =>
    ids
      .map((id) => info.members.find(({ userId }) => userId === id)?.name ?? "Một người")
      .join(", ");
  // Taking it again without them would only fail again and use up a try.
  const away = missing.filter((id) => !online.has(id));

  return (
    <section
      data-slot="round-stuck"
      className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4"
    >
      <p>Thiếu ảnh của {names(missing)}.</p>
      {away.length > 0 ? (
        <p className="text-sm text-muted-foreground">
          {names(away)} đang mất kết nối. Chờ tối đa 20 giây.
        </p>
      ) : null}
      {isHost ? (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            data-slot="retry-round"
            disabled={retrying || away.length > 0}
            onClick={() => void run(onRetry)}
          >
            Chụp lại round này
          </Button>
          <Button type="button" variant="outline" onClick={() => void run(onCancel)}>
            Huỷ session
          </Button>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Chờ host chụp lại round này.</p>
      )}
    </section>
  );
}
