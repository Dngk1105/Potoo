import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { workerEnabled } from "@/server/worker";
import { ClusterMonitor } from "./cluster-monitor";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shell.metadata.cluster");
  return {
    title: t("title"),
    description: t("description"),
  };
}

export default function ClusterPage() {
  if (!workerEnabled()) notFound();
  return <ClusterMonitor />;
}
