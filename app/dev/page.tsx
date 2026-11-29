import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Info, ShieldCheck } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/core/ui";
import { DEV_MODULE_CATALOG } from "./_lib/dev-modules";

export const metadata: Metadata = {
  title: "Dev Sandbox · Phô tô bút",
  description: "Môi trường thử nghiệm độc lập chạy bằng mock adapter cho các gói Phô tô bút.",
};

export default function DevIndexPage() {
  return (
    <main data-slot="dev-index-page" className="flex flex-col gap-6">
      <section className="space-y-2">
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Dev Sandbox
        </h1>
        <p className="max-w-3xl text-sm text-muted-foreground sm:text-base">
          Các màn hình thử nghiệm độc lập chạy hoàn toàn bằng adapter mock, không yêu cầu đăng nhập,
          Supabase hay LiveKit thật. Toàn bộ nhánh <code className="font-mono">/dev/*</code> tự động
          trả về 404 trên production.
        </p>
      </section>

      <section aria-label="Danh sách sandbox" className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {DEV_MODULE_CATALOG.map((item) => (
          <Card key={item.id} variant="elevated" className="flex flex-col justify-between">
            <div>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">{item.badge}</Badge>
                      <Badge variant="outline">{item.statusLabel}</Badge>
                    </div>
                    <CardTitle className="pt-1">{item.title}</CardTitle>
                  </div>
                  <CardAction>
                    <code className="rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">
                      {item.href}
                    </code>
                  </CardAction>
                </div>
                <CardDescription>{item.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-foreground">
                  {item.highlights.map((highlight) => (
                    <li key={highlight} className="flex items-start gap-2">
                      <CheckCircle2
                        className="mt-0.5 size-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <span>{highlight}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </div>
            <CardFooter className="pt-2">
              <Button asChild variant="pill" className="w-full sm:w-auto">
                <Link href={item.href}>
                  Mở {item.href}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
            </CardFooter>
          </Card>
        ))}
      </section>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-primary" aria-hidden="true" />
            <CardTitle>Hướng dẫn nhanh kiểm chứng K6-01 (2 tab đồng bộ)</CardTitle>
          </div>
          <CardDescription>
            Kiểm tra event RoomBus qua BroadcastChannel giữa 2 tab trình duyệt trên cùng máy.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <ol className="list-decimal space-y-1.5 pl-5 text-foreground">
            <li>
              Mở 2 tab trình duyệt cùng vào <code className="font-mono">/dev/room</code> với cùng{" "}
              <code className="font-mono">roomId</code> (mặc định{" "}
              <code className="font-mono">demo-room</code>).
            </li>
            <li>
              Tab 1 chọn role <code className="font-mono">host</code> rồi bấm{" "}
              <strong>Join Room</strong>; Tab 2 chọn role <code className="font-mono">member</code>{" "}
              với identity khác rồi bấm <strong>Join Room</strong>.
            </li>
            <li>
              Ở Tab 2 bấm <strong>READY</strong> để thấy trạng thái cập nhật ở Tab 1; ở Tab 1 bấm{" "}
              <strong>Start Shot</strong> để cả 2 tab chạy countdown đồng bộ và gửi{" "}
              <code className="font-mono">SHOT_UPLOADED</code>.
            </li>
          </ol>
          <div className="flex items-start gap-2 rounded-lg bg-muted p-3 text-xs text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              Guard môi trường chạy trên server trong{" "}
              <code className="font-mono">app/dev/layout.tsx</code>: khi{" "}
              <code className="font-mono">VERCEL_ENV === &quot;production&quot;</code>, mọi yêu cầu
              tới <code className="font-mono">/dev/*</code> đều gọi{" "}
              <code className="font-mono">notFound()</code>.
            </span>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
