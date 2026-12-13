"use client";

import * as React from "react";
import Link from "next/link";
import { LogOut, MonitorSmartphone } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button, Card, CardContent, EmptyState } from "@/core/ui";
import { useRoom } from "../state/room-provider";

function Replaced() {
  const t = useTranslations("room.callGate");
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-4 py-12">
      <EmptyState
        headingAs="h1"
        icon={<MonitorSmartphone className="size-6" aria-hidden="true" />}
        title={t("replacedTitle")}
        description={t("replacedDescription")}
        action={
          <Button type="button" onClick={() => window.location.reload()}>
            {t("replacedAction")}
          </Button>
        }
      />
    </main>
  );
}

/** Shows the room's pages only to people still in it. */
export function CallGate({ children }: { children: React.ReactNode }) {
  const { status, info } = useRoom();
  const t = useTranslations("room.callGate");
  if (status === "replaced") return <Replaced />;
  if (status !== "gone" && info.status !== "ended") return children;
  const ended = info.status === "ended";
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-4 py-12">
      <Card className="w-full max-w-[460px]">
        <CardContent className="flex flex-col items-center gap-4 pt-6 text-center">
          <span
            aria-hidden="true"
            className="inline-flex size-12 items-center justify-center rounded-xl border-2 border-primary bg-accent text-primary"
          >
            <LogOut className="size-6" />
          </span>
          <h1 className="font-display text-2xl font-bold text-foreground">
            {ended ? t("endedTitle") : t("leftTitle")}
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {ended ? t("endedDescription") : t("leftDescription")}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {ended ? null : (
              <Button asChild variant="outline">
                {/* A full load: the call starts over once the person is back in. */}
                <a href={`/room/${info.id}`}>{t("rejoin")}</a>
              </Button>
            )}
            <Button asChild variant={ended ? "default" : "outline"}>
              <Link href="/gallery">{t("openGallery")}</Link>
            </Button>
            <Button asChild variant={ended ? "outline" : "default"}>
              <Link href="/room">{t("enterOtherRoom")}</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
