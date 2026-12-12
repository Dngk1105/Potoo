// Lightweight ISO/IEC 18004 QR Code (Byte mode, EC Level M, Versions 1-10) encoder.
// Zero external dependencies; outputs a boolean module matrix and an SVG path string.

export type QrMatrix = {
  readonly version: number;
  readonly size: number;
  readonly modules: readonly (readonly boolean[])[];
};

type VersionSpec = {
  readonly version: number;
  readonly dataCodewords: number;
  readonly ecPerBlock: number;
  readonly blocksGroup1: number;
  readonly dataPerBlock1: number;
  readonly blocksGroup2: number;
  readonly dataPerBlock2: number;
  readonly alignmentCenters: readonly number[];
};

// Error Correction Level M specifications (ISO/IEC 18004 Table 9 & Annex E) for Versions 1-10.
// Supports up to 213 UTF-8 bytes, enough for invite URLs with query parameters.
const VERSION_SPECS_M: readonly VersionSpec[] = [
  {
    version: 1,
    dataCodewords: 16,
    ecPerBlock: 10,
    blocksGroup1: 1,
    dataPerBlock1: 16,
    blocksGroup2: 0,
    dataPerBlock2: 0,
    alignmentCenters: [],
  },
  {
    version: 2,
    dataCodewords: 28,
    ecPerBlock: 16,
    blocksGroup1: 1,
    dataPerBlock1: 28,
    blocksGroup2: 0,
    dataPerBlock2: 0,
    alignmentCenters: [6, 18],
  },
  {
    version: 3,
    dataCodewords: 44,
    ecPerBlock: 26,
    blocksGroup1: 1,
    dataPerBlock1: 44,
    blocksGroup2: 0,
    dataPerBlock2: 0,
    alignmentCenters: [6, 22],
  },
  {
    version: 4,
    dataCodewords: 64,
    ecPerBlock: 18,
    blocksGroup1: 2,
    dataPerBlock1: 32,
    blocksGroup2: 0,
    dataPerBlock2: 0,
    alignmentCenters: [6, 26],
  },
  {
    version: 5,
    dataCodewords: 86,
    ecPerBlock: 24,
    blocksGroup1: 2,
    dataPerBlock1: 43,
    blocksGroup2: 0,
    dataPerBlock2: 0,
    alignmentCenters: [6, 30],
  },
  {
    version: 6,
    dataCodewords: 108,
    ecPerBlock: 16,
    blocksGroup1: 4,
    dataPerBlock1: 27,
    blocksGroup2: 0,
    dataPerBlock2: 0,
    alignmentCenters: [6, 34],
  },
  {
    version: 7,
    dataCodewords: 124,
    ecPerBlock: 18,
    blocksGroup1: 4,
    dataPerBlock1: 31,
    blocksGroup2: 0,
    dataPerBlock2: 0,
    alignmentCenters: [6, 22, 38],
  },
  {
    version: 8,
    dataCodewords: 154,
    ecPerBlock: 22,
    blocksGroup1: 2,
    dataPerBlock1: 38,
    blocksGroup2: 2,
    dataPerBlock2: 39,
    alignmentCenters: [6, 24, 42],
  },
  {
    version: 9,
    dataCodewords: 182,
    ecPerBlock: 22,
    blocksGroup1: 3,
    dataPerBlock1: 36,
    blocksGroup2: 2,
    dataPerBlock2: 37,
    alignmentCenters: [6, 26, 46],
  },
  {
    version: 10,
    dataCodewords: 216,
    ecPerBlock: 26,
    blocksGroup1: 4,
    dataPerBlock1: 43,
    blocksGroup2: 1,
    dataPerBlock2: 44,
    alignmentCenters: [6, 28, 50],
  },
];

// Precomputed GF(256) exp/log tables with primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11d).
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let value = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = value;
    GF_LOG[value] = i;
    value <<= 1;
    if (value & 0x100) {
      value ^= 0x11d;
    }
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMultiply(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function buildGeneratorPolynomial(degree: number): Uint8Array {
  let poly: Uint8Array<ArrayBufferLike> = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMultiply(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function computeReedSolomonRemainder(data: Uint8Array, ecCount: number): Uint8Array {
  const generator = buildGeneratorPolynomial(ecCount);
  const remainder = new Uint8Array(ecCount);

  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ remainder[0];
    remainder.copyWithin(0, 1);
    remainder[ecCount - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecCount; j++) {
        remainder[j] ^= gfMultiply(generator[j + 1], factor);
      }
    }
  }
  return remainder;
}

function selectVersionSpec(byteLength: number): VersionSpec {
  for (const spec of VERSION_SPECS_M) {
    const countBits = spec.version >= 10 ? 16 : 8;
    const totalBitsNeeded = 4 + countBits + byteLength * 8;
    if (totalBitsNeeded <= spec.dataCodewords * 8) {
      return spec;
    }
  }
  throw new Error(`QR payload exceeds max supported length (${byteLength} bytes).`);
}

function encodeDataCodewords(bytes: Uint8Array, spec: VersionSpec): Uint8Array {
  const totalBits = spec.dataCodewords * 8;
  const bits: number[] = [];

  const pushBits = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i--) {
      bits.push((value >>> i) & 1);
    }
  };

  // Byte mode indicator (0100)
  pushBits(0b0100, 4);
  // Character count indicator (8 bits for V1-V9, 16 bits for V10)
  pushBits(bytes.length, spec.version >= 10 ? 16 : 8);

  for (const byte of bytes) {
    pushBits(byte, 8);
  }

  // Terminator (up to 4 zero bits)
  const terminatorLength = Math.min(4, totalBits - bits.length);
  pushBits(0, terminatorLength);

  // Pad to byte boundary
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  const codewords = new Uint8Array(spec.dataCodewords);
  const dataByteCount = bits.length / 8;
  for (let i = 0; i < dataByteCount; i++) {
    let value = 0;
    for (let bit = 0; bit < 8; bit++) {
      value = (value << 1) | bits[i * 8 + bit];
    }
    codewords[i] = value;
  }

  // Alternating pad bytes 0xEC, 0x11
  const padBytes = [0xec, 0x11];
  for (let i = dataByteCount; i < spec.dataCodewords; i++) {
    codewords[i] = padBytes[(i - dataByteCount) % 2];
  }

  return codewords;
}

function interleaveBlocks(dataCodewords: Uint8Array, spec: VersionSpec): Uint8Array {
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;

  for (let i = 0; i < spec.blocksGroup1; i++) {
    const block = dataCodewords.slice(offset, offset + spec.dataPerBlock1);
    offset += spec.dataPerBlock1;
    dataBlocks.push(block);
    ecBlocks.push(computeReedSolomonRemainder(block, spec.ecPerBlock));
  }

  for (let i = 0; i < spec.blocksGroup2; i++) {
    const block = dataCodewords.slice(offset, offset + spec.dataPerBlock2);
    offset += spec.dataPerBlock2;
    dataBlocks.push(block);
    ecBlocks.push(computeReedSolomonRemainder(block, spec.ecPerBlock));
  }

  const maxDataLen = Math.max(spec.dataPerBlock1, spec.dataPerBlock2);
  const totalBytes = dataCodewords.length + dataBlocks.length * spec.ecPerBlock;
  const output = new Uint8Array(totalBytes);
  let outIndex = 0;

  for (let col = 0; col < maxDataLen; col++) {
    for (const block of dataBlocks) {
      if (col < block.length) {
        output[outIndex++] = block[col];
      }
    }
  }

  for (let col = 0; col < spec.ecPerBlock; col++) {
    for (const ec of ecBlocks) {
      output[outIndex++] = ec[col];
    }
  }

  return output;
}

// Compute 15-bit BCH(15,5) format information for EC Level M (indicator 00) and mask pattern 0..7.
export function computeQrFormatBits(maskPattern: number): number {
  const data = (0b00 << 3) | (maskPattern & 0b111);
  let rem = data << 10;
  const generator = 0x537;
  for (let i = 14; i >= 10; i--) {
    if ((rem >>> i) & 1) {
      rem ^= generator << (i - 10);
    }
  }
  return ((data << 10) | rem) ^ 0x5412;
}

// Compute 18-bit BCH(18,6) version information for Versions >= 7.
function computeVersionBits(version: number): number {
  let rem = version << 12;
  const generator = 0x1f25;
  for (let i = 17; i >= 12; i--) {
    if ((rem >>> i) & 1) {
      rem ^= generator << (i - 12);
    }
  }
  return (version << 12) | rem;
}

function applyMaskPredicate(maskPattern: number, row: number, col: number): boolean {
  switch (maskPattern) {
    case 0:
      return (row + col) % 2 === 0;
    case 1:
      return row % 2 === 0;
    case 2:
      return col % 3 === 0;
    case 3:
      return (row + col) % 3 === 0;
    case 4:
      return (Math.floor(row / 2) + Math.floor(col / 3)) % 2 === 0;
    case 5:
      return ((row * col) % 2) + ((row * col) % 3) === 0;
    case 6:
      return (((row * col) % 2) + ((row * col) % 3)) % 2 === 0;
    case 7:
      return (((row + col) % 2) + ((row * col) % 3)) % 2 === 0;
    default:
      return false;
  }
}

// Penalty for one line of modules: every run of 5+ same-color modules costs 3 + (len - 5).
function linePenalty(line: boolean[]): number {
  let penalty = 0;
  let runColor = line[0];
  let runLen = 1;
  for (let i = 1; i < line.length; i++) {
    if (line[i] === runColor) {
      runLen++;
      continue;
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
    runColor = line[i];
    runLen = 1;
  }
  if (runLen >= 5) penalty += 3 + (runLen - 5);
  return penalty;
}

// Rule 1: runs of 5+ same-color modules in rows and columns.
function runPenalty(modules: boolean[][]): number {
  let penalty = 0;
  for (let i = 0; i < modules.length; i++) {
    penalty += linePenalty(modules[i]);
    penalty += linePenalty(modules.map((row) => row[i]));
  }
  return penalty;
}

// Rule 2: 2x2 blocks of identical color.
function blockPenalty(modules: boolean[][]): number {
  const size = modules.length;
  let penalty = 0;
  for (let row = 0; row < size - 1; row++) {
    for (let col = 0; col < size - 1; col++) {
      const color = modules[row][col];
      const same =
        color === modules[row][col + 1] &&
        color === modules[row + 1][col] &&
        color === modules[row + 1][col + 1];
      if (same) penalty += 3;
    }
  }
  return penalty;
}

// Rule 4: balance of dark vs light modules.
function balancePenalty(modules: boolean[][]): number {
  const size = modules.length;
  const darkCount = modules.reduce((sum, row) => sum + row.filter(Boolean).length, 0);
  const total = size * size;
  const deviation = Math.abs(darkCount * 20 - total * 10);
  return Math.floor(deviation / total) * 10;
}

function evaluatePenalty(modules: boolean[][]): number {
  return runPenalty(modules) + blockPenalty(modules) + balancePenalty(modules);
}

type BaseGrid = { modules: boolean[][]; isFunction: boolean[][] };

function drawFinder(grid: BaseGrid, top: number, left: number) {
  const size = grid.modules.length;
  for (let dy = -1; dy <= 7; dy++) {
    for (let dx = -1; dx <= 7; dx++) {
      const r = top + dy;
      const c = left + dx;
      if (r < 0 || r >= size || c < 0 || c >= size) continue;
      const dist = Math.max(Math.abs(dy - 3), Math.abs(dx - 3));
      setFunctionModule(grid, r, c, dist !== 2 && dist !== 4);
    }
  }
}

function setFunctionModule(grid: BaseGrid, row: number, col: number, dark: boolean) {
  const size = grid.modules.length;
  if (row < 0 || row >= size || col < 0 || col >= size) return;
  grid.modules[row][col] = dark;
  grid.isFunction[row][col] = true;
}

function drawAlignment(grid: BaseGrid, cy: number, cx: number) {
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const dist = Math.max(Math.abs(dy), Math.abs(dx));
      setFunctionModule(grid, cy + dy, cx + dx, dist !== 1);
    }
  }
}

function drawAlignmentPatterns(grid: BaseGrid, centers: readonly number[]) {
  const last = centers.length - 1;
  for (let i = 0; i < centers.length; i++) {
    for (let j = 0; j < centers.length; j++) {
      // Skip the three corners occupied by finder patterns.
      const overlapsFinder = (i === 0 && (j === 0 || j === last)) || (i === last && j === 0);
      if (overlapsFinder) continue;
      drawAlignment(grid, centers[i], centers[j]);
    }
  }
}

function reserveFormatAreas(grid: BaseGrid) {
  const size = grid.modules.length;
  for (let i = 0; i <= 8; i++) {
    if (i === 6) continue;
    setFunctionModule(grid, 8, i, false);
    setFunctionModule(grid, i, 8, false);
  }
  for (let i = size - 8; i < size; i++) {
    setFunctionModule(grid, 8, i, false);
    setFunctionModule(grid, i, 8, false);
  }
  setFunctionModule(grid, size - 8, 8, true);
}

function drawVersionInfo(grid: BaseGrid, version: number) {
  if (version < 7) return;
  const size = grid.modules.length;
  const versionBits = computeVersionBits(version);
  for (let i = 0; i < 18; i++) {
    const dark = ((versionBits >>> i) & 1) === 1;
    const a = size - 11 + (i % 3);
    const b = Math.floor(i / 3);
    setFunctionModule(grid, a, b, dark);
    setFunctionModule(grid, b, a, dark);
  }
}

function buildBaseGrid(spec: VersionSpec): BaseGrid {
  const size = spec.version * 4 + 17;
  const grid: BaseGrid = {
    modules: Array.from({ length: size }, () => Array<boolean>(size).fill(false)),
    isFunction: Array.from({ length: size }, () => Array<boolean>(size).fill(false)),
  };

  // Finder patterns + 1-module separators.
  drawFinder(grid, 0, 0);
  drawFinder(grid, 0, size - 7);
  drawFinder(grid, size - 7, 0);

  // Timing patterns on row 6 and col 6.
  for (let i = 8; i < size - 8; i++) {
    setFunctionModule(grid, 6, i, i % 2 === 0);
    setFunctionModule(grid, i, 6, i % 2 === 0);
  }

  drawAlignmentPatterns(grid, spec.alignmentCenters);
  reserveFormatAreas(grid);
  drawVersionInfo(grid, spec.version);

  return grid;
}

function writeFormatInfo(modules: boolean[][], maskPattern: number) {
  const size = modules.length;
  const formatBits = computeQrFormatBits(maskPattern);

  // ISO/IEC 18004 Figure 25 first copy around top-left finder:
  // bit 0 (LSB) at (0, 8) down to bit 5 at (5, 8), bit 6 at (7, 8), bit 7 at (8, 8),
  // bit 8 at (8, 7), and bits 9..14 (MSB) right-to-left along row 8 from col 5 to col 0.
  for (let i = 0; i <= 5; i++) {
    modules[i][8] = ((formatBits >>> i) & 1) === 1;
  }
  modules[7][8] = ((formatBits >>> 6) & 1) === 1;
  modules[8][8] = ((formatBits >>> 7) & 1) === 1;
  modules[8][7] = ((formatBits >>> 8) & 1) === 1;
  for (let i = 9; i < 15; i++) {
    modules[8][14 - i] = ((formatBits >>> i) & 1) === 1;
  }

  // ISO/IEC 18004 second copy: bits 0..7 right-to-left along row 8 (cols size-1..size-8),
  // bits 8..14 top-to-bottom along col 8 (rows size-7..size-1), plus fixed dark module at (size-8, 8).
  for (let i = 0; i < 8; i++) {
    modules[8][size - 1 - i] = ((formatBits >>> i) & 1) === 1;
  }
  for (let i = 8; i < 15; i++) {
    modules[size - 15 + i][8] = ((formatBits >>> i) & 1) === 1;
  }
  modules[size - 8][8] = true;
}

function codewordBit(codewords: Uint8Array, bitIndex: number): boolean {
  if (bitIndex >= codewords.length * 8) return false;
  return ((codewords[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1) === 1;
}

// Place data bits in upward/downward 2-column zig-zag starting from bottom-right.
function placeDataBits(grid: BaseGrid, codewords: Uint8Array) {
  const size = grid.modules.length;
  let bitIndex = 0;
  for (let pair = size - 1; pair >= 1; pair -= 2) {
    // Column 6 holds the timing pattern, so pairs at or left of it shift one column left.
    const right = pair > 6 ? pair : pair - 1;
    const upward = ((right + 1) & 2) === 0;
    for (let vert = 0; vert < size; vert++) {
      const row = upward ? size - 1 - vert : vert;
      for (let dx = 0; dx < 2; dx++) {
        const col = right - dx;
        if (grid.isFunction[row][col]) continue;
        grid.modules[row][col] = codewordBit(codewords, bitIndex);
        bitIndex++;
      }
    }
  }
}

function applyMask(grid: BaseGrid, mask: number): boolean[][] {
  return grid.modules.map((row, r) =>
    row.map((cell, c) => {
      if (grid.isFunction[r][c]) return cell;
      return applyMaskPredicate(mask, r, c) ? !cell : cell;
    }),
  );
}

/**
 * Encodes a UTF-8 string into a scannable ISO/IEC 18004 QR Code matrix (EC Level M).
 */
export function encodeQrMatrix(text: string): QrMatrix {
  const bytes = new TextEncoder().encode(text);
  const spec = selectVersionSpec(bytes.length);
  const dataCodewords = encodeDataCodewords(bytes, spec);
  const allCodewords = interleaveBlocks(dataCodewords, spec);
  const grid = buildBaseGrid(spec);
  placeDataBits(grid, allCodewords);

  // Evaluate all 8 mask patterns and pick the one with the lowest penalty score.
  let bestMask = 0;
  let bestScore = Number.POSITIVE_INFINITY;
  let bestGrid = grid.modules;

  for (let mask = 0; mask < 8; mask++) {
    const candidate = applyMask(grid, mask);
    writeFormatInfo(candidate, mask);
    const score = evaluatePenalty(candidate);
    if (score < bestScore) {
      bestScore = score;
      bestMask = mask;
      bestGrid = candidate;
    }
  }

  writeFormatInfo(bestGrid, bestMask);

  return {
    version: spec.version,
    size: grid.modules.length,
    modules: bestGrid,
  };
}

/**
 * Converts a QR matrix into a single compact SVG path string (`M...h1v1h-1z`) with quiet zone offset.
 */
export function qrMatrixToSvgPath(matrix: QrMatrix, quietZone = 4): string {
  const segments: string[] = [];
  for (let row = 0; row < matrix.size; row++) {
    let col = 0;
    while (col < matrix.size) {
      if (!matrix.modules[row][col]) {
        col++;
        continue;
      }
      const startCol = col;
      while (col < matrix.size && matrix.modules[row][col]) {
        col++;
      }
      const runLength = col - startCol;
      segments.push(`M${startCol + quietZone} ${row + quietZone}h${runLength}v1h-${runLength}z`);
    }
  }
  return segments.join("");
}
