"use client";

import * as React from "react";
import { Copy, ExternalLink } from "lucide-react";
import { Button, useToast } from "@/core/ui";
import { chromeLink, mobileOs, safeNextPath } from "./in-app-browser";

const neverChanges = () => () => {};

/** Buttons that take the visitor out of the app's web view. Needs the browser, so it is a client component. */
export function OpenInBrowserActions({ next }: { next: string }) {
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
      toast({ title: "Đã sao chép link", description: "Dán vào Chrome hoặc Safari để mở." });
    } catch {
      toast({ title: "Chưa sao chép được", description: "Bấm giữ link bên dưới để chép tay." });
    }
  };

  return (
    <div className="flex w-full flex-col gap-3">
      {chrome ? (
        <Button asChild size="lg" data-slot="open-in-chrome-button">
          <a href={chrome}>
            <ExternalLink className="size-4" aria-hidden="true" />
            <span>Mở bằng Chrome</span>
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
        <span>Sao chép link</span>
      </Button>
      <p className="text-xs break-all text-muted-foreground" data-slot="open-in-browser-url">
        {target?.href}
      </p>
      <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
        {chrome ? <li>Bấm &ldquo;Mở bằng Chrome&rdquo;.</li> : null}
        <li>
          {chrome ? "Không được thì bấm" : "Bấm"} dấu ⋯ ở góc màn hình, chọn &ldquo;Mở bằng trình
          duyệt&rdquo;.
        </li>
        <li>Vẫn không được thì bấm &ldquo;Sao chép link&rdquo;, dán vào Chrome hoặc Safari.</li>
      </ol>
    </div>
  );
}
