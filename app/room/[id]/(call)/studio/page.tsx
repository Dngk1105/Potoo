import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import * as React from "react";
import { useTranslations } from "next-intl";
import { Loading } from "@/core/ui";
import { RoomStudio } from "./room-studio";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shell.metadata.roomStudio");
  return {
    title: t("title"),
  };
}

export default function RoomStudioPage() {
  const t = useTranslations("shell.roomStudio");
  return (
    <React.Suspense fallback={<Loading label={t("loading")} />}>
      <RoomStudio />
    </React.Suspense>
  );
}
