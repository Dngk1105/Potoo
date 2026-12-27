"use client";

import { useTranslations } from "next-intl";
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

async function run(action: () => Promise<boolean>, failedTitle: string) {
  if (!(await action())) toast({ title: failedTitle, variant: "destructive" });
}

/** A round that did not get everyone's shot: the host decides. */
export function StuckRound({ missing, retrying, onRetry, onCancel }: StuckRoundProps) {
  const t = useTranslations("booth.stuckRound");
  const failedTitle = t("actionFailed");
  const { info, isHost, online } = useRoom();
  const [asking, setAsking] = React.useState(false);
  const names = (ids: readonly string[]) =>
    ids
      .map((id) => info.members.find(({ userId }) => userId === id)?.name ?? t("someone"))
      .join(", ");
  // Taking it again without them would only fail again and use up a try.
  const away = missing.filter((id) => !online.has(id));

  return (
    <section
      data-slot="round-stuck"
      className="flex flex-col gap-3 rounded-xl border-2 border-mango-deep bg-mango-soft p-4 text-mango-ink"
    >
      <p className="font-display text-lg">{t("missing", { names: names(missing) })}</p>
      <span aria-hidden="true" className="pb-wait-bar">
        <span className="pb-wait-fill" />
      </span>
      {away.length > 0 ? <p className="text-sm">{t("away", { names: names(away) })}</p> : null}
      {isHost ? (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            data-slot="retry-round"
            disabled={retrying || away.length > 0}
            onClick={() => void run(onRetry, failedTitle)}
          >
            {t("retryRound")}
          </Button>
          {asking ? null : (
            <Button type="button" variant="outline" onClick={() => setAsking(true)}>
              {t("cancelButton")}
            </Button>
          )}
          {asking ? (
            <div role="alert" className="flex w-full flex-wrap items-center gap-2">
              <p className="w-full text-sm font-medium">{t("cancelQuestion")}</p>
              <Button
                type="button"
                variant="destructive"
                onClick={() => void run(onCancel, failedTitle)}
              >
                {t("confirmCancel")}
              </Button>
              <Button type="button" variant="outline" onClick={() => setAsking(false)}>
                {t("keepButton")}
              </Button>
            </div>
          ) : null}
        </div>
      ) : (
        <p className="text-sm">{t("waitHost")}</p>
      )}
    </section>
  );
}
