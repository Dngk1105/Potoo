import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";
import { renderWithIntl } from "@/core/i18n/test-utils";
import { computeQrFormatBits, encodeQrMatrix, qrMatrixToSvgPath } from "../logic/qr-code";
import { MIN_QR_QUIET_ZONE, RoomQrCode } from "./qr-code-svg";

const SAMPLE_ROOM_ID = "12345678-1234-4234-8234-123456789abc";

describe("QR code generator", () => {
  test("encodes invite URL into a valid QR matrix with finder, timing, and dark module", () => {
    const url = `https://potoo.app/room?roomId=${SAMPLE_ROOM_ID}`;
    const matrix = encodeQrMatrix(url);

    expect(matrix.version).toBeGreaterThanOrEqual(2);
    expect(matrix.size).toBe(matrix.version * 4 + 17);
    expect(matrix.modules).toHaveLength(matrix.size);

    expect(matrix.modules[0][0]).toBe(true);
    expect(matrix.modules[0][6]).toBe(true);
    expect(matrix.modules[6][0]).toBe(true);
    expect(matrix.modules[3][3]).toBe(true);
    expect(matrix.modules[1][1]).toBe(false);

    expect(matrix.modules[3][matrix.size - 4]).toBe(true);
    expect(matrix.modules[matrix.size - 4][3]).toBe(true);
    expect(matrix.modules[matrix.size - 8][8]).toBe(true);

    expect(matrix.modules[6][8]).toBe(true);
    expect(matrix.modules[6][9]).toBe(false);
    expect(matrix.modules[8][6]).toBe(true);
    expect(matrix.modules[9][6]).toBe(false);

    const path = qrMatrixToSvgPath(matrix, 4);
    expect(path.startsWith("M")).toBe(true);
    expect(path.length).toBeGreaterThan(100);

    // ISO/IEC 18004 format information verification: both copies must decode to the same valid BCH(15,5) EC-M format word.
    const validFormatWords = new Set(
      Array.from({ length: 8 }, (_, mask) => computeQrFormatBits(mask)),
    );
    let topLeftBits = 0;
    for (let i = 0; i <= 5; i++) {
      if (matrix.modules[i][8]) topLeftBits |= 1 << i;
    }
    if (matrix.modules[7][8]) topLeftBits |= 1 << 6;
    if (matrix.modules[8][8]) topLeftBits |= 1 << 7;
    if (matrix.modules[8][7]) topLeftBits |= 1 << 8;
    for (let i = 9; i < 15; i++) {
      if (matrix.modules[8][14 - i]) topLeftBits |= 1 << i;
    }

    let splitCopyBits = 0;
    for (let i = 0; i < 8; i++) {
      if (matrix.modules[8][matrix.size - 1 - i]) splitCopyBits |= 1 << i;
    }
    for (let i = 8; i < 15; i++) {
      if (matrix.modules[matrix.size - 15 + i][8]) splitCopyBits |= 1 << i;
    }

    expect(validFormatWords.has(topLeftBits)).toBe(true);
    expect(splitCopyBits).toBe(topLeftBits);
  });

  // These matrices were read back by a full QR decoder before this test replaced it (2026-12-10).
  // If the encoder changes, scan the new codes with a phone before updating the digests.
  test.each([
    "482910",
    `https://potoo.app/room?roomId=${SAMPLE_ROOM_ID}`,
    `https://potoo-staging.vercel.app/room?roomId=${SAMPLE_ROOM_ID}&from=qr`,
    "Phô tô bút · Phòng chụp 4 người",
    `https://example.com/${"a".repeat(110)}`,
    `https://example.com/${"b".repeat(160)}`,
    `https://example.com/${"c".repeat(190)}`,
  ])("still draws the verified code for %s", (input) => {
    const { modules } = encodeQrMatrix(input);
    const drawn = modules.map((row) => row.map(Number).join("")).join("/");
    expect(createHash("sha256").update(drawn).digest("hex").slice(0, 16)).toMatchSnapshot();
  });

  test("renders RoomQrCode SVG on fixed white surface with pure black ink and >=4-module quiet zone", () => {
    const html = renderWithIntl(
      <RoomQrCode
        value="https://potoo.app/room?pin=482910"
        label="QR phòng 482 910"
        quietZone={1}
      />,
    );

    expect(html).toContain('data-slot="room-qr-frame"');
    expect(html).toContain(`data-quiet-zone="${MIN_QR_QUIET_ZONE}"`);
    expect(html).toContain("bg-qr-surface");
    expect(html).toContain("text-qr-ink");
    expect(html).toContain('data-slot="room-qr-surface"');
    expect(html).toContain("fill-qr-surface");
    expect(html).toContain('data-slot="room-qr-svg"');
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="QR phòng 482 910"');
    expect(html).toContain('fill="currentColor"');
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});
