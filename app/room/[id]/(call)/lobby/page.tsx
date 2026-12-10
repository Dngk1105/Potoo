import type { Metadata } from "next";
import { LobbyScreen } from "@/modules/lobby";

export const metadata: Metadata = { title: "Lobby · Phô tô bút" };

export default function LobbyPage() {
  return <LobbyScreen />;
}
