import * as React from "react";
import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/core/ui";
import { OpenInBrowserActions } from "./open-in-browser-actions";
import { safeNextPath } from "./in-app-browser";

export const metadata: Metadata = {
  title: "Mở bằng trình duyệt · Phô tô bút",
  description:
    "Zalo, Messenger không cho đăng nhập Google và bật camera. Mở link bằng Chrome hoặc Safari.",
  robots: { index: false },
};

async function OpenInBrowserContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  const path = safeNextPath(Array.isArray(next) ? next[0] : next);
  return (
    <main
      data-slot="open-in-browser-page"
      className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12"
    >
      <Card>
        <CardHeader>
          <CardTitle className="font-display text-2xl">Mở bằng Chrome hoặc Safari</CardTitle>
          <CardDescription className="leading-relaxed">
            Trình duyệt trong Zalo, Messenger hay Facebook không cho đăng nhập Google và hay chặn
            camera. Mở link này ở trình duyệt chính của máy để vào chụp.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <OpenInBrowserActions next={path} />
          <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
            <li>Bấm nút trên, hoặc dấu ⋯ ở góc rồi chọn &ldquo;Mở bằng trình duyệt&rdquo;.</li>
            <li>Nếu không được, bấm &ldquo;Sao chép link&rdquo; và dán vào Chrome hoặc Safari.</li>
          </ol>
        </CardContent>
      </Card>
    </main>
  );
}

export default function OpenInBrowserPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  return (
    <React.Suspense fallback={null}>
      <OpenInBrowserContent searchParams={searchParams} />
    </React.Suspense>
  );
}
