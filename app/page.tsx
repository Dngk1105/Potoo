import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { RecentStrips } from "@/modules/gallery";
import { HomeHero } from "./_components/home-hero";
import { HomeSky } from "./_components/home-sky";
import { HomeSteps } from "./_components/home-steps";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shell.metadata.home");
  return {
    title: t("title"),
    description: t("description"),
  };
}

export default function HomePage() {
  return (
    <main
      data-slot="home-page"
      className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 px-4 py-6 sm:px-6 sm:py-10"
    >
      <HomeSky />
      <HomeHero />
      <RecentStrips />
      <HomeSteps />
    </main>
  );
}
