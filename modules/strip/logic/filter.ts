import type { StripFilter } from "./types";

type Step = readonly [
  name: "grayscale" | "sepia" | "saturate" | "contrast" | "brightness",
  amount: number,
];

const PRESETS: Record<string, readonly Step[]> = {
  bw: [
    ["grayscale", 1],
    ["contrast", 1.1],
  ],
  warm: [
    ["sepia", 0.5],
    ["contrast", 1.05],
  ],
  cool: [
    ["saturate", 0.75],
    ["contrast", 1.05],
  ],
  pop: [
    ["saturate", 1.5],
    ["contrast", 1.1],
  ],
  bright: [
    ["brightness", 1.12],
    ["saturate", 0.9],
  ],
};

function stepsOf(filter: StripFilter): readonly Step[] {
  const preset = PRESETS[filter.name];
  if (preset) return preset;
  const names = ["brightness", "contrast", "saturate"] as const;
  return names.flatMap((name) => {
    const amount = filter.params[name];
    return typeof amount === "number" ? [[name, amount] as const] : [];
  });
}

/** CSS (and canvas) filter for a strip filter; unknown names change nothing. */
export function canvasFilter(filter: StripFilter | null): string {
  const steps = filter ? stepsOf(filter) : [];
  return steps.map(([name, amount]) => `${name}(${amount})`).join(" ") || "none";
}

/** Three rows (red, green, blue) of four: red, green and blue shares, then an offset out of 255. */
export type ColorMatrix = readonly (readonly [number, number, number, number])[];

const IDENTITY: ColorMatrix = [
  [1, 0, 0, 0],
  [0, 1, 0, 0],
  [0, 0, 1, 0],
];
const LUMA = [0.2126, 0.7152, 0.0722] as const;
const SEPIA = [
  [0.393, 0.769, 0.189],
  [0.349, 0.686, 0.168],
  [0.272, 0.534, 0.131],
] as const;

/** `amount` 1 keeps the colors, 0 gives `target`. */
function blend(target: (row: number, column: number) => number, amount: number): ColorMatrix {
  const cell = (row: number, column: number) =>
    target(row, column) * (1 - amount) + (row === column ? amount : 0);
  return [0, 1, 2].map((row) => [cell(row, 0), cell(row, 1), cell(row, 2), 0] as const);
}

/** The same numbers browsers use for these CSS filters. */
function matrixOf([name, amount]: Step): ColorMatrix {
  switch (name) {
    case "grayscale":
      return blend((_, column) => LUMA[column]!, 1 - amount);
    case "saturate":
      return blend((_, column) => LUMA[column]!, amount);
    case "sepia":
      return blend((row, column) => SEPIA[row]![column]!, 1 - amount);
    case "brightness":
      return blend(() => 0, amount);
    case "contrast":
      return blend(() => 0, amount).map(([r, g, b]) => [r, g, b, 127.5 * (1 - amount)] as const);
  }
}

function compose(after: ColorMatrix, before: ColorMatrix): ColorMatrix {
  return after.map(([r, g, b, offset]) => {
    const column = (i: 0 | 1 | 2 | 3) => r * before[0]![i] + g * before[1]![i] + b * before[2]![i];
    return [column(0), column(1), column(2), column(3) + offset] as const;
  });
}

/** The filter as one matrix, for browsers whose canvas cannot filter. */
export function colorMatrix(filter: StripFilter): ColorMatrix {
  return stepsOf(filter).reduce((total, step) => compose(matrixOf(step), total), IDENTITY);
}

/** Changes RGBA pixels in place. */
export function recolor(pixels: Uint8ClampedArray, matrix: ColorMatrix) {
  for (let i = 0; i < pixels.length; i += 4) {
    const [r, g, b] = [pixels[i]!, pixels[i + 1]!, pixels[i + 2]!];
    matrix.forEach((row, channel) => {
      pixels[i + channel] = row[0] * r + row[1] * g + row[2] * b + row[3];
    });
  }
}
