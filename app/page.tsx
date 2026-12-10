import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/core/ui";
import { RecentStrips } from "@/modules/gallery";
import { HomeArt } from "./_components/home-art";

export const metadata: Metadata = {
  title: "Phô tô bút · Photobooth online cho nhóm bạn",
  description: "Tạo room, bật video call, đếm ngược chụp cùng lúc và giữ chung một strip.",
};

const STEPS = [
  { title: "Rủ bạn", text: "Gửi link hoặc mã PIN. Một room có tối đa 4 người." },
  { title: "Tạo dáng", text: "Chọn frame, đeo tai mèo, đếm ngược rồi chụp cùng lúc." },
  { title: "Giữ strip", text: "Cả nhóm chung một strip. Mỗi người lưu và chỉnh bản của mình." },
] as const;

export default function HomePage() {
  return (
    <main
      data-slot="home-page"
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-14 px-4 py-8 sm:px-6 sm:py-14"
    >
      <section data-slot="home-hero" className="grid items-center gap-8 lg:grid-cols-2 lg:gap-14">
        <div className="flex flex-col items-start gap-5">
          <h1 className="font-display text-5xl leading-none sm:text-7xl">Phô tô bút</h1>
          <p className="max-w-md text-lg leading-relaxed text-pretty text-muted-foreground sm:text-xl">
            Mỗi đứa một nơi, vẫn chụp chung một strip. Gọi video, đếm ngược, tách!
          </p>
          <Button asChild size="lg" data-slot="home-enter-room-cta" className="px-10 py-4 text-xl">
            <Link href="/room/new">
              <span>Vào chụp</span>
              <ArrowRight className="size-5" aria-hidden="true" />
            </Link>
          </Button>
        </div>
        <HomeArt className="mx-auto w-full max-w-md lg:max-w-none" />
      </section>

      <RecentStrips />

      <ol data-slot="home-steps-summary" className="grid gap-x-10 gap-y-6 sm:grid-cols-3">
        {STEPS.map(({ title, text }) => (
          <li key={title}>
            <h2 className="font-display text-xl">{title}</h2>
            <p className="mt-1 leading-relaxed text-muted-foreground">{text}</p>
          </li>
        ))}
      </ol>
    </main>
  );
}
