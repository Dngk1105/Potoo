"use client";

import * as React from "react";
import { Image as ImageIcon, Layers, Sparkles, Sticker, Type } from "lucide-react";
import type { FrameManifest } from "@/core/contracts";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/core/ui";

interface FramePreset {
  id: string;
  label: string;
  description: string;
  manifest: FrameManifest;
}

const MOCK_FRAME_PRESETS: readonly FramePreset[] = [
  {
    id: "strip-4",
    label: "Strip dọc 4 shot",
    description: "Khung 2×6 chuẩn photobooth với 4 slot xếp dọc.",
    manifest: {
      version: 1,
      width: 600,
      height: 1800,
      overlay: "frames/editorial-navy-4shot.png",
      slots: [
        { x: 48, y: 64, width: 504, height: 360, radius: 16 },
        { x: 48, y: 452, width: 504, height: 360, radius: 16 },
        { x: 48, y: 840, width: 504, height: 360, radius: 16 },
        { x: 48, y: 1228, width: 504, height: 360, radius: 16 },
      ],
    },
  },
  {
    id: "grid-2x2",
    label: "Lưới 2×2 (4×6)",
    description: "Bố cục 4 slot dạng lưới cân đối cho ảnh nhóm.",
    manifest: {
      version: 1,
      width: 1200,
      height: 1500,
      overlay: "frames/ice-grid-2x2.png",
      slots: [
        { x: 72, y: 96, width: 504, height: 560, radius: 20 },
        { x: 624, y: 96, width: 504, height: 560, radius: 20 },
        { x: 72, y: 704, width: 504, height: 560, radius: 20 },
        { x: 624, y: 704, width: 504, height: 560, radius: 20 },
      ],
    },
  },
  {
    id: "editorial-3",
    label: "Editorial 3 shot",
    description: "1 slot ngang lớn ở trên kèm 2 slot nhỏ bên dưới.",
    manifest: {
      version: 1,
      width: 900,
      height: 1200,
      overlay: "frames/editorial-hero-3shot.png",
      slots: [
        { x: 60, y: 72, width: 780, height: 520, radius: 24 },
        { x: 60, y: 632, width: 372, height: 390, radius: 20 },
        { x: 468, y: 632, width: 372, height: 390, radius: 20 },
      ],
    },
  },
] as const;

const MOCK_STICKERS = ["HUST 2026", "Phô tô bút", "Smile!", "Besties"] as const;

export function CanvasSandbox() {
  const [presetId, setPresetId] = React.useState<string>(MOCK_FRAME_PRESETS[0].id);
  const [activeStickers, setActiveStickers] = React.useState<readonly string[]>(["Phô tô bút"]);
  const [caption, setCaption] = React.useState("Kỷ niệm cuối tuần · Phô tô bút");

  const activePreset =
    MOCK_FRAME_PRESETS.find((item) => item.id === presetId) ?? MOCK_FRAME_PRESETS[0];
  const { manifest } = activePreset;

  const toggleSticker = React.useCallback((label: string) => {
    setActiveStickers((current) =>
      current.includes(label) ? current.filter((item) => item !== label) : [...current, label],
    );
  }, []);

  return (
    <main data-slot="dev-canvas-sandbox" className="flex flex-col gap-6">
      <section className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">studio</Badge>
          <Badge variant="outline">Mock FrameManifest</Badge>
        </div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Studio Canvas Sandbox
        </h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Khung thử nghiệm độc lập cho <code className="font-mono">modules/studio/</code> với dữ
          liệu mock <code className="font-mono">FrameManifest</code>, bố cục slot và các tab công cụ{" "}
          <code className="font-mono">StudioTool</code>.
        </p>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card variant="elevated" className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Công cụ Studio (Mock)</CardTitle>
            <CardDescription>
              Chuyển preset frame, bật sticker mẫu hoặc đổi caption để kiểm tra bố cục.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="frame">
              <TabsList className="w-full justify-start overflow-x-auto">
                <TabsTrigger value="frame">
                  <Layers className="size-4" aria-hidden="true" />
                  Frame
                </TabsTrigger>
                <TabsTrigger value="sticker">
                  <Sticker className="size-4" aria-hidden="true" />
                  Sticker
                </TabsTrigger>
                <TabsTrigger value="text">
                  <Type className="size-4" aria-hidden="true" />
                  Text
                </TabsTrigger>
              </TabsList>

              <TabsContent value="frame" className="space-y-2.5 pt-2">
                {MOCK_FRAME_PRESETS.map((preset) => {
                  const selected = preset.id === activePreset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setPresetId(preset.id)}
                      className={`flex min-h-11 w-full cursor-pointer flex-col items-start gap-1 rounded-xl border p-3.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        selected
                          ? "border-primary bg-accent text-accent-foreground"
                          : "border-border bg-card text-card-foreground hover:bg-muted/60"
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="font-display text-sm font-semibold">{preset.label}</span>
                        <Badge variant={selected ? "default" : "outline"}>
                          {preset.manifest.slots.length} slots
                        </Badge>
                      </div>
                      <span className="text-xs text-muted-foreground">{preset.description}</span>
                    </button>
                  );
                })}
              </TabsContent>

              <TabsContent value="sticker" className="space-y-3 pt-2">
                <p className="text-xs text-muted-foreground">
                  Chọn sticker mock để gắn lên khung preview strip:
                </p>
                <div className="flex flex-wrap gap-2">
                  {MOCK_STICKERS.map((label) => {
                    const enabled = activeStickers.includes(label);
                    return (
                      <Button
                        key={label}
                        size="sm"
                        variant={enabled ? "default" : "outline"}
                        onClick={() => toggleSticker(label)}
                      >
                        <Sparkles className="size-3.5" aria-hidden="true" />
                        {label}
                      </Button>
                    );
                  })}
                </div>
              </TabsContent>

              <TabsContent value="text" className="space-y-3 pt-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="dev-canvas-caption"
                    className="text-sm font-medium text-foreground"
                  >
                    Chú thích chân strip
                  </label>
                  <Input
                    id="dev-canvas-caption"
                    value={caption}
                    onChange={(event) => setCaption(event.target.value)}
                    placeholder="Nhập caption cho strip"
                  />
                </div>
              </TabsContent>
            </Tabs>

            <div className="mt-5 space-y-1.5">
              <p className="text-xs font-semibold text-muted-foreground uppercase">
                FrameManifest JSON
              </p>
              <pre className="max-h-52 overflow-auto rounded-lg border border-border bg-muted p-3 font-mono text-xs text-foreground">
                {JSON.stringify(manifest, null, 2)}
              </pre>
            </div>
          </CardContent>
        </Card>

        <Card variant="elevated" className="lg:col-span-7">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Strip Preview ({activePreset.label})</CardTitle>
                <CardDescription>
                  Kích thước canvas: {manifest.width}×{manifest.height} px · Overlay:{" "}
                  <code className="font-mono">{manifest.overlay}</code>
                </CardDescription>
              </div>
              <Badge variant="accent">Fabric.js placeholder</Badge>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-4">
            <Card variant="photoFrame" className="w-full max-w-sm">
              <div className="space-y-3 rounded-lg bg-secondary/40 p-3">
                <div
                  className={
                    activePreset.id === "grid-2x2"
                      ? "grid grid-cols-2 gap-2.5"
                      : activePreset.id === "editorial-3"
                        ? "grid grid-cols-2 gap-2.5"
                        : "flex flex-col gap-2.5"
                  }
                >
                  {manifest.slots.map((slot, index) => (
                    <div
                      key={`${slot.x}-${slot.y}`}
                      className={`flex flex-col items-center justify-center gap-1 rounded-lg border border-border bg-muted p-4 text-center ${
                        activePreset.id === "editorial-3" && index === 0
                          ? "col-span-2 aspect-video"
                          : "aspect-4/3"
                      }`}
                    >
                      <ImageIcon className="size-5 text-muted-foreground" aria-hidden="true" />
                      <span className="font-display text-xs font-semibold text-foreground">
                        Slot #{index + 1}
                      </span>
                      <span className="font-mono text-xs text-muted-foreground">
                        {slot.width}×{slot.height}
                      </span>
                    </div>
                  ))}
                </div>

                {activeStickers.length > 0 ? (
                  <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                    {activeStickers.map((sticker) => (
                      <Badge key={sticker} variant="accent">
                        {sticker}
                      </Badge>
                    ))}
                  </div>
                ) : null}

                <p className="pt-1 text-center font-display text-sm font-semibold text-foreground">
                  {caption || "Phô tô bút"}
                </p>
              </div>
            </Card>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
