"use client";

import * as React from "react";
import { Copy, Play } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, useToast } from "@/core/ui";
import { runVision, type VisionDelegate, type VisionResult } from "@/modules/group-slot";

type Mode = VisionDelegate | "both";
type Row = { delegate: VisionDelegate; result?: VisionResult; error?: string };

const MODES: readonly { id: Mode; label: string }[] = [
  { id: "both", label: "GPU rồi CPU" },
  { id: "GPU", label: "Chỉ GPU" },
  { id: "CPU", label: "Chỉ CPU" },
];

function drawResult(canvas: HTMLCanvasElement, source: HTMLImageElement, result: VisionResult) {
  const { width, height } = source;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  // Scale the mask (model size) up to the image, then use it as the alpha of the cutout.
  const maskCanvas = document.createElement("canvas");
  maskCanvas.width = result.mask.width;
  maskCanvas.height = result.mask.height;
  maskCanvas.getContext("2d")?.putImageData(result.mask, 0, 0);

  const person = document.createElement("canvas");
  person.width = width;
  person.height = height;
  const pctx = person.getContext("2d");
  if (!pctx) return;
  pctx.drawImage(maskCanvas, 0, 0, width, height);
  const gray = pctx.getImageData(0, 0, width, height);
  for (let i = 0; i < gray.data.length; i += 4) gray.data[i + 3] = gray.data[i];
  pctx.putImageData(gray, 0, 0);
  pctx.globalCompositeOperation = "source-in";
  pctx.drawImage(source, 0, 0);

  // Checkerboard behind the cutout makes a dirty edge easy to see.
  const cell = Math.max(8, Math.round(width / 40));
  for (let y = 0; y * cell < height; y += 1) {
    for (let x = 0; x * cell < width; x += 1) {
      ctx.fillStyle = (x + y) % 2 === 0 ? "#cccccc" : "#ffffff";
      ctx.fillRect(x * cell, y * cell, cell, cell);
    }
  }
  ctx.drawImage(person, 0, 0);
  ctx.lineWidth = Math.max(2, width / 200);
  ctx.strokeStyle = "#ff00aa";
  for (const face of result.faces) {
    ctx.strokeRect(face.x * width, face.y * height, face.width * width, face.height * height);
  }
}

function ResultCard({ row, source }: { row: Row; source: HTMLImageElement }) {
  const { result } = row;
  // A callback ref draws once when the canvas appears, and again only if the inputs change.
  const canvasRef = React.useCallback(
    (canvas: HTMLCanvasElement | null) => {
      if (canvas && result) drawResult(canvas, source, result);
    },
    [result, source],
  );

  if (!result) {
    return (
      <Card data-slot="vision-result" data-delegate={row.delegate}>
        <CardHeader>
          <CardTitle className="text-base">{row.delegate}: lỗi</CardTitle>
        </CardHeader>
        <CardContent className="text-sm break-words text-destructive">{row.error}</CardContent>
      </Card>
    );
  }
  return (
    <Card data-slot="vision-result" data-delegate={row.delegate}>
      <CardHeader>
        <CardTitle className="text-base">{row.delegate}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <canvas ref={canvasRef} className="max-h-80 w-full rounded-md border object-contain" />
        <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
          <dt className="text-muted-foreground">Tải model</dt>
          <dd>{result.loadMs} ms</dd>
          <dt className="text-muted-foreground">Tách nền</dt>
          <dd>{result.segmentMs} ms</dd>
          <dt className="text-muted-foreground">Dò mặt</dt>
          <dd>
            {result.faceMs} ms, thấy {result.faces.length} mặt
          </dd>
          <dt className="text-muted-foreground">Người chiếm</dt>
          <dd>{Math.round(result.stats.foregroundRatio * 100)}% ảnh</dd>
          <dt className="text-muted-foreground">Viền mờ</dt>
          <dd>{Math.round(result.stats.softEdgeRatio * 100)}%</dd>
        </dl>
      </CardContent>
    </Card>
  );
}

function summary(rows: readonly Row[]) {
  return {
    userAgent: navigator.userAgent,
    rows: rows.map(({ delegate, result, error }) => ({
      delegate,
      error,
      loadMs: result?.loadMs,
      segmentMs: result?.segmentMs,
      faceMs: result?.faceMs,
      faces: result?.faces.length,
      foregroundRatio: result?.stats.foregroundRatio,
      softEdgeRatio: result?.stats.softEdgeRatio,
    })),
  };
}

async function loadImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function runOne(image: HTMLImageElement, delegate: VisionDelegate): Promise<Row> {
  try {
    return { delegate, result: await runVision(image, delegate) };
  } catch (error) {
    return { delegate, error: error instanceof Error ? error.message : String(error) };
  }
}

/** Try background cutting and face finding on one picture, on GPU and CPU. For phones and laptops of the team. */
export function VisionSandbox() {
  const { toast } = useToast();
  const [mode, setMode] = React.useState<Mode>("both");
  const [image, setImage] = React.useState<HTMLImageElement | null>(null);
  const [rows, setRows] = React.useState<Row[]>([]);
  const [busy, setBusy] = React.useState(false);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setRows([]);
    try {
      setImage(await loadImage(file));
    } catch {
      toast({ title: "Không mở được ảnh", description: "Chọn ảnh JPEG hoặc PNG." });
    }
  };

  const run = async () => {
    if (!image) return;
    setBusy(true);
    setRows([]);
    const delegates: VisionDelegate[] = mode === "both" ? ["GPU", "CPU"] : [mode];
    for (const delegate of delegates) {
      const row = await runOne(image, delegate);
      setRows((previous) => [...previous, row]);
    }
    setBusy(false);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(summary(rows), null, 2));
      toast({ title: "Đã sao chép kết quả" });
    } catch {
      toast({ title: "Chưa sao chép được" });
    }
  };

  return (
    <section data-slot="dev-vision-sandbox" className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <Badge variant="outline" className="w-fit">
          group-slot · thử trình duyệt
        </Badge>
        <h1 className="font-display text-2xl font-bold">Thử tách nền và dò mặt</h1>
        <p className="text-sm text-muted-foreground">
          Chọn một ảnh của chính bạn (ảnh không rời máy). Trang chạy MediaPipe ngay trong trình
          duyệt, đo thời gian và vẽ hình đã cắt nền trên ô caro để xem viền có sạch không. Lần đầu
          cần mạng để tải model.
        </p>
      </header>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          type="file"
          accept="image/*"
          data-slot="vision-file"
          className="text-sm"
          onChange={(event) => void pick(event.target.files?.[0])}
        />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Chế độ chạy">
          {MODES.map((item) => (
            <Button
              key={item.id}
              type="button"
              size="sm"
              variant={mode === item.id ? "default" : "outline"}
              onClick={() => setMode(item.id)}
            >
              {item.label}
            </Button>
          ))}
        </div>
        <Button type="button" disabled={!image || busy} onClick={() => void run()}>
          <Play className="size-4" aria-hidden="true" />
          <span>{busy ? "Đang chạy..." : "Chạy thử"}</span>
        </Button>
        {rows.length > 0 ? (
          <Button type="button" variant="outline" onClick={() => void copy()}>
            <Copy className="size-4" aria-hidden="true" />
            <span>Sao chép kết quả</span>
          </Button>
        ) : null}
      </div>

      {image ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {rows.map((row) => (
            <ResultCard key={row.delegate} row={row} source={image} />
          ))}
        </div>
      ) : null}
    </section>
  );
}
