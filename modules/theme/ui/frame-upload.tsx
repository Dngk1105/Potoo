"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { Upload } from "lucide-react";
import { Button } from "@/core/ui";
import { FrameFileError, uploadFrame } from "../data/upload-frame";
import { browserClient } from "../state/browser-client";

/** Add a frame of one's own, for one's own rooms. */
export function FrameUpload({ onUploaded }: { onUploaded: (frameId: string) => void }) {
  const t = useTranslations("studio.theme.frameUpload");
  const input = React.useRef<HTMLInputElement>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function upload(file: File) {
    setBusy(true);
    setError(null);
    try {
      onUploaded(await uploadFrame(browserClient(), file));
    } catch (reason) {
      setError(reason instanceof FrameFileError ? reason.message : t("uploadFailed"));
    }
    setBusy(false);
  }

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <input
        ref={input}
        type="file"
        accept="image/png"
        hidden
        data-slot="frame-file"
        onChange={(event) => {
          const file = event.target.files?.[0];
          // So that picking the same file again counts as a change.
          event.target.value = "";
          if (file) void upload(file);
        }}
      />
      <Button
        type="button"
        variant="outline"
        disabled={busy}
        onClick={() => input.current?.click()}
      >
        <Upload aria-hidden="true" />
        {busy ? t("uploading") : t("upload")}
      </Button>
      <span className="text-muted-foreground">{t("hint")}</span>
      {error ? (
        <p role="alert" className="w-full text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
