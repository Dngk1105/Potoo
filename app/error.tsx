"use client";

import * as React from "react";
import { ErrorFallbackView, readSafeErrorDigest } from "./_components/error-view";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const digest = readSafeErrorDigest(error);

  React.useEffect(() => {
    // Log only a safe opaque reference instead of printing potential secret-bearing details.
    console.error("[app/error]", digest ? { digest } : { code: "runtime-error" });
  }, [digest]);

  return <ErrorFallbackView digest={digest} onReset={reset} />;
}
