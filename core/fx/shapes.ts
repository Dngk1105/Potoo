/** Shapes the effect layer can draw. Themes, accessories and filters name them. */
export const FX_SHAPES = [
  "star",
  "heart",
  "ribbon",
  "dot",
  "ring",
  "snow",
  "diamond",
  "balloon",
  "sun",
  "bubble",
  "petal",
] as const;

export type FxShape = (typeof FX_SHAPES)[number];

export const isFxShape = (value: unknown): value is FxShape => FX_SHAPES.includes(value as FxShape);

type Pen = Pick<
  CanvasRenderingContext2D,
  | "beginPath"
  | "moveTo"
  | "lineTo"
  | "arc"
  | "ellipse"
  | "closePath"
  | "fill"
  | "stroke"
  | "fillRect"
  | "bezierCurveTo"
  | "lineWidth"
  | "strokeStyle"
  | "fillStyle"
>;

function star(pen: Pen, r: number, points: number, inner: number) {
  pen.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const radius = i % 2 === 0 ? r : r * inner;
    const angle = (Math.PI * i) / points - Math.PI / 2;
    pen.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  pen.closePath();
  pen.fill();
}

function snow(pen: Pen, r: number) {
  pen.lineWidth = Math.max(1, r / 4);
  pen.beginPath();
  for (let i = 0; i < 3; i++) {
    const angle = (Math.PI * i) / 3;
    pen.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
    pen.lineTo(-Math.cos(angle) * r, -Math.sin(angle) * r);
  }
  pen.stroke();
}

function heart(pen: Pen, r: number) {
  pen.beginPath();
  pen.moveTo(0, r * 0.9);
  pen.bezierCurveTo(-r * 1.2, 0, -r * 0.6, -r, 0, -r * 0.35);
  pen.bezierCurveTo(r * 0.6, -r, r * 1.2, 0, 0, r * 0.9);
  pen.fill();
}

function balloon(pen: Pen, r: number) {
  pen.beginPath();
  pen.ellipse(0, -r * 0.2, r * 0.7, r * 0.85, 0, 0, Math.PI * 2);
  pen.fill();
  pen.lineWidth = Math.max(1, r / 8);
  pen.beginPath();
  pen.moveTo(0, r * 0.65);
  pen.lineTo(0, r * 1.4);
  pen.stroke();
}

function petal(pen: Pen, r: number) {
  for (let i = 0; i < 5; i++) {
    const angle = (Math.PI * 2 * i) / 5;
    pen.beginPath();
    pen.ellipse(
      Math.cos(angle) * r * 0.5,
      Math.sin(angle) * r * 0.5,
      r * 0.45,
      r * 0.3,
      angle,
      0,
      Math.PI * 2,
    );
    pen.fill();
  }
}

function sun(pen: Pen, r: number) {
  pen.beginPath();
  pen.arc(0, 0, r * 0.5, 0, Math.PI * 2);
  pen.fill();
  pen.lineWidth = Math.max(1, r / 6);
  pen.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (Math.PI * i) / 4;
    pen.moveTo(Math.cos(angle) * r * 0.7, Math.sin(angle) * r * 0.7);
    pen.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
  }
  pen.stroke();
}

function ring(pen: Pen, r: number, width: number) {
  pen.lineWidth = Math.max(1, width);
  pen.beginPath();
  pen.arc(0, 0, r * 0.7, 0, Math.PI * 2);
  pen.stroke();
}

function dot(pen: Pen, r: number) {
  pen.beginPath();
  pen.arc(0, 0, r * 0.5, 0, Math.PI * 2);
  pen.fill();
}

const DRAW: Record<FxShape, (pen: Pen, r: number) => void> = {
  star: (pen, r) => star(pen, r, 4, 0.38),
  diamond: (pen, r) => star(pen, r, 2, 0.55),
  heart,
  ribbon: (pen, r) => pen.fillRect(-r, -r * 0.3, r * 2, r * 0.6),
  dot,
  ring: (pen, r) => ring(pen, r, r / 4),
  bubble: (pen, r) => ring(pen, r, r / 7),
  snow,
  balloon,
  sun,
  petal,
};

/** Draws one shape of radius `r` around the pen's origin, in one color. */
export function drawShape(pen: Pen, shape: FxShape, r: number, color: string) {
  pen.fillStyle = color;
  pen.strokeStyle = color;
  DRAW[shape](pen, r);
}
