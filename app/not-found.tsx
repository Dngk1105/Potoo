import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Camera, Compass, Home } from "lucide-react";
import { Badge, Button, EmptyState } from "@/core/ui";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shell.metadata.notFound");
  return {
    title: t("title"),
    description: t("description"),
  };
}

export default function NotFound() {
  const t = useTranslations("shell.notFound");
  return (
    <main
      data-slot="not-found-page"
      className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-4 py-12 sm:px-6 sm:py-16"
    >
      <EmptyState
        headingAs="h1"
        className="w-full shadow-md"
        icon={<Compass className="size-7" />}
        badge={<Badge variant="secondary">{t("badge")}</Badge>}
        title={t("title")}
        description={t("description")}
        action={
          <>
            <Button asChild variant="pill" data-slot="not-found-home-link">
              <Link href="/">
                <Home className="size-4" aria-hidden="true" />
                <span>{t("home")}</span>
              </Link>
            </Button>
            <Button asChild variant="outline" data-slot="not-found-room-link">
              <Link href="/room">
                <Camera className="size-4" aria-hidden="true" />
                <span>{t("room")}</span>
              </Link>
            </Button>
          </>
        }
      />
    </main>
  );
}
