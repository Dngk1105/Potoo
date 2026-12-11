import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import * as React from "react";
import { useTranslations } from "next-intl";
import { Loading } from "@/core/ui";
import { RoomGallery } from "@/modules/gallery";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shell.metadata.roomGallery");
  return {
    title: t("title"),
  };
}

async function Gallery({ params }: { params: Promise<{ id: string }> }) {
  return <RoomGallery roomId={(await params).id.toLowerCase()} />;
}

export default function RoomGalleryPage({ params }: { params: Promise<{ id: string }> }) {
  const t = useTranslations("shell.roomGallery");
  return (
    <React.Suspense fallback={<Loading label={t("loading")} />}>
      <Gallery params={params} />
    </React.Suspense>
  );
}
