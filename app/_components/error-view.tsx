"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { Badge, Button, EmptyState } from "@/core/ui";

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
        badge={<Badge variant="destructive">500 · Lỗi hệ thống</Badge>}
        title="Đã xảy ra sự cố ngoài ý muốn"
        description="Hệ thống gặp lỗi khi xử lý trang này. Thử tải lại đoạn vừa rồi hoặc quay về trang chủ để tiếp tục dùng Phô tô bút."
        action={
          <>
            <Button data-slot="error-retry-button" variant="pill" onClick={() => onReset()}>
              <RotateCcw className="size-4" aria-hidden="true" />
              <span>Thử lại</span>
            </Button>
            <Button asChild variant="outline" data-slot="error-home-link">
              <Link href="/">
                <Home className="size-4" aria-hidden="true" />
                <span>Về trang chủ</span>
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
            Mã sự cố: {digest}
          </p>
        ) : null}
      </EmptyState>
    </main>
  );
}
