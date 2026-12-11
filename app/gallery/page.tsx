import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PersonalGallery } from "@/modules/gallery";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shell.metadata.gallery");
  return {
    title: t("title"),
    description: t("description"),
  };
}

export default function GalleryPage() {
  return <PersonalGallery />;
}
