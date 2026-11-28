"use client";

import * as React from "react";
import {
  Camera,
  CameraOff,
  FlipHorizontal2,
  Grid3x3,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { createMockMediaSource } from "@/core/adapters";
import type { EffectParams } from "@/core/contracts";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  cn,
  useToast,
} from "@/core/ui";

interface FilterPreset {
  id: string;
  name: string;
  lutPath: string;
  description: string;
  previewFilterClass: string;
}

const MOCK_FILTER_PRESETS: readonly FilterPreset[] = [
  {
    id: "neutral",
    name: "Gốc (Neutral)",
    lutPath: "filters/neutral-512.png",
    description: "Giữ màu gốc từ camera, chưa áp LUT.",
    previewFilterClass: "",
  },
  {
    id: "ice-editorial",
    name: "Ice Editorial",
    lutPath: "filters/ice-editorial-512.png",
    description: "Tông lạnh trong trẻo, tăng nhẹ độ tương phản.",
    previewFilterClass: "contrast-110 saturate-90 brightness-105",
  },
  {
    id: "warm-film",
    name: "Warm Film 35mm",
    lutPath: "filters/warm-film-512.png",
    description: "Ánh ấm kiểu film cổ điển.",
    previewFilterClass: "sepia-50 contrast-105 saturate-125",
  },
  {
    id: "bw-contrast",
    name: "B&W Contrast",
    lutPath: "filters/bw-contrast-512.png",
    description: "Đen trắng tương phản cao chuẩn studio.",
    previewFilterClass: "grayscale contrast-125",
  },
  {
    id: "soft-studio",
    name: "Soft Studio",
    lutPath: "filters/soft-studio-512.png",
    description: "Ánh sáng mềm, nâng sáng nhẹ cho chân dung.",
    previewFilterClass: "brightness-110 saturate-110",
  },
] as const;

const INTENSITY_STEPS = [0.5, 0.75, 1] as const;

export function FilterSandbox() {
  const { toast } = useToast();
  const [selectedPresetId, setSelectedPresetId] = React.useState<string>(MOCK_FILTER_PRESETS[0].id);
  const [intensity, setIntensity] = React.useState<number>(1);
  const [mirror, setMirror] = React.useState(true);
  const [removeBackground, setRemoveBackground] = React.useState(false);
  const [showGrid, setShowGrid] = React.useState(true);

  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = React.useState(false);
  const [cameraLoading, setCameraLoading] = React.useState(false);

  const activePreset =
    MOCK_FILTER_PRESETS.find((preset) => preset.id === selectedPresetId) ?? MOCK_FILTER_PRESETS[0];

  const effectParams: EffectParams = React.useMemo(
    () => ({
      filterId: activePreset.id,
      lutPath: activePreset.lutPath,
      intensity,
      mirror,
      removeBackground,
    }),
    [activePreset.id, activePreset.lutPath, intensity, mirror, removeBackground],
  );

  const stopCamera = React.useCallback(() => {
    const stream = streamRef.current;
    streamRef.current = null;
    if (stream) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  React.useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  React.useEffect(() => {
    const element = videoRef.current;
    if (!element) return;
    element.srcObject = cameraActive ? streamRef.current : null;
  }, [cameraActive]);

  const handleToggleCamera = React.useCallback(async () => {
    if (cameraActive) {
      stopCamera();
      return;
    }

    setCameraLoading(true);
    try {
      const stream = await createMockMediaSource().getStream({
        video: { width: 640, height: 360, frameRate: 24 },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraActive(true);
    } catch (error) {
      stopCamera();
      toast({
        title: "Không thể bật cam giả",
        description: error instanceof Error ? error.message : "Lỗi nguồn video mock.",
        variant: "destructive",
      });
    } finally {
      setCameraLoading(false);
    }
  }, [cameraActive, stopCamera, toast]);

  return (
    <main data-slot="dev-filter-sandbox" className="flex flex-col gap-6">
      <section className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">booth</Badge>
          <Badge variant="outline">Mock EffectParams · LUT 512×512</Badge>
        </div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Booth Filter &amp; Effect Sandbox
        </h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Khung thử nghiệm độc lập cho <code className="font-mono">modules/booth/</code>: chuyển
          preset filter LUT, cấu hình <code className="font-mono">EffectParams</code> và bật nguồn
          video giả từ <code className="font-mono">createMockMediaSource()</code>.
        </p>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card variant="elevated" className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SlidersHorizontal className="size-4 text-primary" aria-hidden="true" />
              Preset Filter LUT
            </CardTitle>
            <CardDescription>
              Chọn preset mẫu và bật/tắt các cờ trong{" "}
              <code className="font-mono">EffectParams</code>.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              {MOCK_FILTER_PRESETS.map((preset) => {
                const selected = preset.id === activePreset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setSelectedPresetId(preset.id)}
                    className={cn(
                      "flex min-h-11 w-full cursor-pointer flex-col items-start gap-0.5 rounded-xl border px-3.5 py-2.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      selected
                        ? "border-primary bg-accent text-accent-foreground"
                        : "border-border bg-card text-card-foreground hover:bg-muted/60",
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="font-display text-sm font-semibold">{preset.name}</span>
                      <code className="font-mono text-xs text-muted-foreground">{preset.id}</code>
                    </div>
                    <span className="text-xs text-muted-foreground">{preset.description}</span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2">
              <span className="text-xs font-semibold text-muted-foreground uppercase">
                Cường độ LUT (Intensity)
              </span>
              <div className="flex flex-wrap gap-2">
                {INTENSITY_STEPS.map((step) => (
                  <Button
                    key={step}
                    size="sm"
                    variant={intensity === step ? "default" : "outline"}
                    onClick={() => setIntensity(step)}
                  >
                    {Math.round(step * 100)}%
                  </Button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant={mirror ? "default" : "outline"}
                onClick={() => setMirror((prev) => !prev)}
              >
                <FlipHorizontal2 className="size-4" aria-hidden="true" />
                Lật gương: {mirror ? "Bật" : "Tắt"}
              </Button>
              <Button
                size="sm"
                variant={removeBackground ? "default" : "outline"}
                onClick={() => setRemoveBackground((prev) => !prev)}
              >
                <Sparkles className="size-4" aria-hidden="true" />
                Tách nền: {removeBackground ? "Bật" : "Tắt"}
              </Button>
              <Button
                size="sm"
                variant={showGrid ? "default" : "outline"}
                onClick={() => setShowGrid((prev) => !prev)}
              >
                <Grid3x3 className="size-4" aria-hidden="true" />
                Lưới 3×3
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-6 lg:col-span-7">
          <Card variant="photoFrame">
            <CardHeader className="px-3 pt-3 pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Booth Preview · {activePreset.name}</CardTitle>
                  <CardDescription>
                    Minh họa filter trực quan trên cam giả hoặc khung placeholder.
                  </CardDescription>
                </div>
                <Button
                  size="sm"
                  variant={cameraActive ? "destructive" : "secondary"}
                  disabled={cameraLoading}
                  onClick={() => void handleToggleCamera()}
                >
                  {cameraActive ? (
                    <>
                      <CameraOff className="size-4" aria-hidden="true" />
                      Tắt cam giả
                    </>
                  ) : (
                    <>
                      <Camera className="size-4" aria-hidden="true" />
                      {cameraLoading ? "Đang bật cam..." : "Bật cam giả"}
                    </>
                  )}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="px-3 pb-3">
              <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-border bg-secondary/60">
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className={cn(
                    "h-full w-full object-cover transition-all",
                    mirror && "-scale-x-100",
                    activePreset.previewFilterClass,
                    !cameraActive && "hidden",
                  )}
                />
                {!cameraActive ? (
                  <div
                    className={cn(
                      "flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-secondary via-accent to-muted p-6 text-center transition-all",
                      activePreset.previewFilterClass,
                    )}
                  >
                    <Sparkles className="size-8 text-primary" aria-hidden="true" />
                    <p className="font-display text-base font-semibold text-foreground">
                      Preset: {activePreset.name} ({Math.round(intensity * 100)}%)
                    </p>
                    <p className="max-w-sm text-xs text-muted-foreground">
                      Bấm <strong>Bật cam giả</strong> để thử trực tiếp trên luồng{" "}
                      <code className="font-mono">/mock/booth.mp4</code>.
                    </p>
                  </div>
                ) : null}

                {showGrid ? (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3"
                  >
                    {Array.from({ length: 9 }).map((_, index) => (
                      <div key={index} className="border border-border/40" />
                    ))}
                  </div>
                ) : null}

                <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                  <Badge variant="default">{activePreset.name}</Badge>
                  {removeBackground ? <Badge variant="accent">Tách nền (mock)</Badge> : null}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>EffectParams Snapshot</CardTitle>
              <CardDescription>
                Dữ liệu tham số chuẩn <code className="font-mono">EffectParams</code> từ{" "}
                <code className="font-mono">core/contracts</code> sẵn sàng truyền vào plugin{" "}
                <code className="font-mono">Effect</code>.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <pre className="overflow-auto rounded-lg border border-border bg-muted p-3 font-mono text-xs text-foreground">
                {JSON.stringify(effectParams, null, 2)}
              </pre>
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}
