import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { BoothScreen } from "@/modules/booth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shell.metadata.booth");
  return {
    title: t("title"),
  };
}

export default function BoothPage() {
  return <BoothScreen />;
}
