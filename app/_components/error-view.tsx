"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { Badge, Button, EmptyState } from "@/core/ui";
import { useTranslations } from "next-intl";

const SAFE_DIGEST_PATTERN = /^[a-zA-Z0-9_-]{4,64}$/;

// Only expose Next.js opaque error digests; never render raw error.message or stack traces.
export function readSafeErrorDigest(error: unknown): string | null {
  if (!error || typeof error !== "object" || !("digest" in error)) {
    return null;
  }
  const digest = (error as { digest?: unknown }).digest;
  if (typeof digest !== "string") {
    return null;
  }
  const trimmed = digest.trim();
  return SAFE_DIGEST_PATTERN.test(trimmed) ? trimmed : null;
}

export interface ErrorFallbackViewProps {
  digest: string | null;
  onReset: () => void;
}

export function ErrorFallbackView({ digest, onReset }: ErrorFallbackViewProps) {
  const t = useTranslations("shell.error");
  return (
    <main
      data-slot="error-page"
      className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-4 py-12 sm:px-6 sm:py-16"
    >
      <EmptyState
        headingAs="h1"
        tone="destructive"
        className="w-full shadow-md"
        icon={<AlertTriangle className="size-7" />}
        badge={<Badge variant="destructive">{t("badge")}</Badge>}
        title={t("title")}
        description={t("description")}
        action={
          <>
            <Button data-slot="error-retry-button" variant="pill" onClick={() => onReset()}>
              <RotateCcw className="size-4" aria-hidden="true" />
              <span>{t("retry")}</span>
            </Button>
            <Button asChild variant="outline" data-slot="error-home-link">
              <Link href="/">
                <Home className="size-4" aria-hidden="true" />
                <span>{t("home")}</span>
              </Link>
            </Button>
          </>
        }
      >
        {digest ? (
          <p
            data-slot="error-digest"
            className="mx-auto w-fit rounded-md border border-border bg-muted/60 px-3 py-1 font-mono text-xs text-muted-foreground"
          >
            {t("digest", { digest })}
          </p>
        ) : null}
      </EmptyState>
    </main>
  );
}
