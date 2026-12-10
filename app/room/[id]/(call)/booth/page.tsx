import type { Metadata } from "next";
import { BoothScreen } from "@/modules/booth";

export const metadata: Metadata = { title: "Booth · Phô tô bút" };

export default function BoothPage() {
  return <BoothScreen />;
}
