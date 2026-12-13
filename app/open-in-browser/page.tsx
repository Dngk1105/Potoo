import * as React from "react";
import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/core/ui";
import { getTranslations } from "next-intl/server";
import { OpenInBrowserActions } from "./open-in-browser-actions";
import { safeNextPath } from "./in-app-browser";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shell.metadata.openInBrowser");
  return {
    title: t("title"),
    description: t("description"),
    robots: { index: false },
  };
}

async function OpenInBrowserContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const t = await getTranslations("shell.openInBrowser");
  const { next } = await searchParams;
  const path = safeNextPath(Array.isArray(next) ? next[0] : next);
  return (
    <main
      data-slot="open-in-browser-page"
      className="mx-auto flex w-full max-w-[390px] flex-1 flex-col justify-center px-3 py-4 sm:px-4 sm:py-12"
    >
      <Card>
        <CardHeader>
          <CardTitle as="h1" className="text-2xl">
            {t("title")}
          </CardTitle>
          <CardDescription className="leading-relaxed">{t("description")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <OpenInBrowserActions next={path} />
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
