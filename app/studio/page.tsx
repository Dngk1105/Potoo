import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import * as React from "react";
import { SavedStripStudio } from "@/modules/studio";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shell.metadata.studio");
  return {
    title: t("title"),
    description: t("description"),
  };
}

export default function StudioPage() {
  return (
    <React.Suspense fallback={null}>
      <SavedStripStudio galleryHref="/gallery" themed />
    </React.Suspense>
  );
}
