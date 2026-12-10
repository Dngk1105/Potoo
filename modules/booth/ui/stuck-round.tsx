"use client";

import * as React from "react";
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
  const [asking, setAsking] = React.useState(false);
  const names = (ids: readonly string[]) =>
    ids
      .map((id) => info.members.find(({ userId }) => userId === id)?.name ?? "Một người")
      .join(", ");
  // Taking it again without them would only fail again and use up a try.
  const away = missing.filter((id) => !online.has(id));

  return (
    <section
      data-slot="round-stuck"
      className="flex flex-col gap-3 rounded-2xl bg-sun p-4 text-sun-ink"
    >
      <p className="font-display text-lg">Thiếu ảnh của {names(missing)}.</p>
      {away.length > 0 ? (
        <p className="text-sm">{names(away)} đang mất kết nối. Chờ tối đa 20 giây.</p>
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
          {asking ? null : (
            <Button type="button" variant="outline" onClick={() => setAsking(true)}>
              Huỷ session
            </Button>
          )}
          {asking ? (
            <div role="alert" className="flex w-full flex-wrap items-center gap-2">
              <p className="w-full text-sm font-medium">
                Huỷ thì mất mọi ảnh của session này. Huỷ thật không?
              </p>
              <Button type="button" variant="destructive" onClick={() => void run(onCancel)}>
                Huỷ session
              </Button>
              <Button type="button" variant="outline" onClick={() => setAsking(false)}>
                Không huỷ
              </Button>
            </div>
          ) : null}
        </div>
      ) : (
        <p className="text-sm">Chờ host chụp lại round này.</p>
      )}
    </section>
  );
}
