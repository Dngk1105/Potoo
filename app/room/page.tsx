import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { NewRoomScreen } from "@/modules/room";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shell.metadata.room");
  return {
    title: t("title"),
  };
}

export default function RoomPage() {
  return <NewRoomScreen />;
}
