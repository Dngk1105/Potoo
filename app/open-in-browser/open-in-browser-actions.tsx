"use client";

import * as React from "react";
import { Copy, ExternalLink } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button, useToast } from "@/core/ui";
import { chromeLink, mobileOs, safeNextPath } from "./in-app-browser";

const neverChanges = () => () => {};

/** Buttons that take the visitor out of the app's web view. Needs the browser, so it is a client component. */
export function OpenInBrowserActions({ next }: { next: string }) {
  const t = useTranslations("shell.openInBrowser");
  const { toast } = useToast();
  // The server knows neither; both appear once the page runs.
  const origin = React.useSyncExternalStore(
    neverChanges,
    () => window.location.origin,
    () => null,
  );
  const target = origin ? new URL(safeNextPath(next), origin) : null;
  const chrome = target && chromeLink(mobileOs(navigator.userAgent), target);

  const copy = async () => {
    if (!target) return;
    try {
      await navigator.clipboard.writeText(target.href);
      toast({ title: t("copiedTitle"), description: t("copiedDescription") });
    } catch {
      toast({ title: t("copyFailedTitle"), description: t("copyFailedDescription") });
    }
  };

  return (
    <div className="flex w-full flex-col gap-3">
      {chrome ? (
        <Button asChild size="lg" data-slot="open-in-chrome-button">
          <a href={chrome}>
            <ExternalLink className="size-4" aria-hidden="true" />
            <span>{t("openChrome")}</span>
          </a>
        </Button>
      ) : null}
      <Button
        type="button"
        size="lg"
        // Where there is no Chrome link, copying is the way.
        variant={chrome ? "outline" : "default"}
        onClick={copy}
        data-slot="copy-link-button"
      >
        <Copy className="size-4" aria-hidden="true" />
        <span>{t("copyLink")}</span>
      </Button>
      <p className="text-xs break-all text-muted-foreground" data-slot="open-in-browser-url">
        {target?.href}
      </p>
      <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
        {chrome ? <li>{t("openChromeStep")}</li> : null}
        <li>
          {chrome ? t("menuStepFallbackWithChrome") : t("menuStepFallback")} {t("menuStepRest")}
        </li>
        <li>{t("copyFallbackStep")}</li>
      </ol>
    </div>
  );
}
