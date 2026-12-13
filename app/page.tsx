import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { OutdoorSky } from "@/core/fx";
import { Button } from "@/core/ui";
import { RecentStrips } from "@/modules/gallery";
import { HomeArt } from "./_components/home-art";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shell.metadata.home");
  return {
    title: t("title"),
    description: t("description"),
  };
}

export default function HomePage() {
  const t = useTranslations("shell.home");
  const steps = [
    { title: t("step1Title"), text: t("step1Text") },
    { title: t("step2Title"), text: t("step2Text") },
    { title: t("step3Title"), text: t("step3Text") },
  ];
  return (
    <main
      data-slot="home-page"
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-14 px-4 py-8 sm:px-6 sm:py-14"
    >
      <OutdoorSky />
      <section data-slot="home-hero" className="grid items-center gap-8 lg:grid-cols-2 lg:gap-14">
        <div className="flex flex-col items-start gap-5">
          <h1 className="font-display text-[42px] leading-none font-black sm:text-5xl lg:text-7xl">
            {t("heroTitle")}
          </h1>
          <p className="max-w-md text-lg leading-relaxed text-pretty text-muted-foreground sm:text-xl">
            {t("heroDescription")}
          </p>
          <Button asChild size="lg" data-slot="home-enter-room-cta" className="px-10 py-4 text-xl">
            <Link href="/room/new">
              <span>{t("enterRoom")}</span>
              <ArrowRight className="size-5" aria-hidden="true" />
            </Link>
          </Button>
        </div>
        <HomeArt className="mx-auto w-full max-w-md lg:max-w-none" />
      </section>

      <RecentStrips />

      <ol data-slot="home-steps-summary" className="grid gap-x-10 gap-y-6 sm:grid-cols-3">
        {steps.map(({ title, text }) => (
          <li key={title}>
            <h2 className="font-display text-xl">{title}</h2>
            <p className="mt-1 leading-relaxed text-muted-foreground">{text}</p>
          </li>
        ))}
      </ol>
    </main>
  );
}
