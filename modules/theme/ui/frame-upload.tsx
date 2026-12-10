"use client";

import * as React from "react";
import { Upload } from "lucide-react";
import { Button } from "@/core/ui";
import { FrameFileError, uploadFrame } from "../data/upload-frame";
import { browserClient } from "../state/browser-client";

/** Add a frame of one's own, for one's own rooms. */
export function FrameUpload({ onUploaded }: { onUploaded: (frameId: string) => void }) {
  const input = React.useRef<HTMLInputElement>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function upload(file: File) {
    setBusy(true);
    setError(null);
    try {
      onUploaded(await uploadFrame(browserClient(), file));
    } catch (reason) {
      setError(
        reason instanceof FrameFileError
          ? reason.message
          : "Chưa tải lên được. Thử lại sau ít giây.",
      );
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
        {busy ? "Đang tải lên…" : "Tải frame của bạn"}
      </Button>
      <span className="text-muted-foreground">
        Ảnh PNG có lỗ trong suốt, mỗi lỗ là một slot. Chỉ dùng trong room của bạn.
      </span>
      {error ? (
        <p role="alert" className="w-full text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
