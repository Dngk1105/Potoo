"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/core/ui";

/** Off unless the deployment sets the flag; then nothing of this feature shows. */
const FEATURE_ON = process.env.NEXT_PUBLIC_WORKER_ENABLED === "1";

async function setProcessing(roomId: string, enabled: boolean): Promise<boolean> {
  const response = await fetch(`/api/rooms/${roomId}/processing`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ enabled }),
  }).catch(() => null);
  return response?.ok ?? false;
}

/** The person's own switch: let a machine of the cluster cut them out of their video. */
export function ServerProcessing({
  roomId,
  connected = true,
}: {
  roomId: string;
  connected?: boolean;
}) {
  const t = useTranslations("studio.effects.serverProcessing");
  const [on, setOn] = React.useState(false);
  const [asking, setAsking] = React.useState(false);
  const [problem, setProblem] = React.useState(false);

  React.useEffect(() => {
    if (!FEATURE_ON || !connected) return;
    const abort = new AbortController();
    fetch(`/api/rooms/${roomId}/processing`, { signal: abort.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((state: { enabled?: boolean } | null) => setOn(state?.enabled === true))
      .catch(() => {});
    return () => abort.abort();
  }, [roomId, connected]);

  if (!FEATURE_ON) return null;

  async function change(enabled: boolean) {
    const done = await setProcessing(roomId, enabled);
    setProblem(!done);
    if (done) setOn(enabled);
    setAsking(false);
  }

  return (
    <div data-slot="server-processing" className="flex flex-col items-start gap-1">
      <Button
        type="button"
        size="sm"
        variant={on ? "default" : "outline"}
        aria-pressed={on}
        onClick={() => (on ? void change(false) : setAsking(true))}
      >
        {t("toggle")}
      </Button>
      {problem ? (
        <p role="status" className="text-xs text-muted-foreground">
          {t("problem")}
        </p>
      ) : null}
      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("askTitle")}</DialogTitle>
            <DialogDescription>{t("askDescription")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                {t("decline")}
              </Button>
            </DialogClose>
            <Button type="button" onClick={() => void change(true)}>
              {t("accept")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
