import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LobbyScreen } from "@/modules/lobby";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shell.metadata.lobby");
  return {
    title: t("title"),
  };
}

export default function LobbyPage() {
  return <LobbyScreen />;
}
