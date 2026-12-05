import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Camera, Download, Frame } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/core/ui";

export const metadata: Metadata = {
  title: "Phô tô bút · Photobooth online cho nhóm bạn",
  description:
    "Tạo room, bật video call, đếm ngược chụp cùng lúc, ghép ảnh vào khung và tải strip về máy.",
};

const INTRO_STEPS = [
  {
    number: "01",
    title: "Chọn khung ảnh",
    description: "Host chọn bố cục strip và đồng bộ tức thời tới toàn bộ thành viên trong room.",
    icon: Frame,
  },
  {
    number: "02",
    title: "Chụp ảnh",
    description: "Video call lưới đối xứng tối đa 8 người, đếm ngược chung một nhịp theo host.",
    icon: Camera,
  },
  {
    number: "03",
    title: "Tải về máy",
    description: "Xem trước strip thành phẩm, đổi nhanh bố cục khung và tải ảnh độ nét cao.",
    icon: Download,
  },
] as const;

export default function HomePage() {
  return (
    <main
      data-slot="home-page"
      className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center gap-10 px-4 py-12 sm:px-6 sm:py-16"
    >
      <section
        data-slot="home-hero"
        className="mx-auto flex max-w-2xl flex-col items-center gap-5 text-center"
      >
        <Badge variant="outline">Photobooth online · Tối đa 8 người</Badge>

        <h1 className="font-display text-4xl leading-tight font-bold tracking-tight text-foreground sm:text-5xl">
          Phô tô bút
        </h1>

        <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Photobooth trực tuyến tối giản cho nhóm bạn: tạo room chụp đơn, chụp đôi hoặc chụp nhóm,
          đếm ngược đồng bộ theo nhịp host và lưu strip kỷ niệm ngay trên trình duyệt.
        </p>

        <div className="pt-2">
          <Button asChild size="lg" variant="default" data-slot="home-enter-room-cta">
            <Link href="/room">
              <span>Vào phòng chụp</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </section>

      <section
        aria-label="Luồng chụp ảnh 3 bước"
        data-slot="home-steps-summary"
        className="grid grid-cols-1 gap-4 sm:grid-cols-3"
      >
        {INTRO_STEPS.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.number} data-slot={`home-step-${item.number}`}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-xs font-bold tracking-widest text-muted-foreground uppercase">
                    Bước {item.number}
                  </span>
                  <Icon className="size-4 text-foreground" aria-hidden="true" />
                </div>
                <CardTitle className="pt-1 text-lg">{item.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription className="leading-relaxed">{item.description}</CardDescription>
              </CardContent>
            </Card>
          );
        })}
      </section>
    </main>
  );
}
