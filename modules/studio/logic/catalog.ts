import type { StripDecor, StripDoc } from "@/modules/strip";

/** Built-in stickers, in public/stickers. Themes bring their own. */
export const STICKERS = [
  { label: "Tim", asset: "/stickers/album/heart.svg" },
  { label: "Ngôi sao", asset: "/stickers/album/star.svg" },
  { label: "Lấp lánh", asset: "/stickers/album/sparkle.svg" },
  { label: "Mặt cười", asset: "/stickers/album/smile.svg" },
  { label: "Vương miện", asset: "/stickers/album/crown.svg" },
  { label: "Bong bóng thoại", asset: "/stickers/album/bubble.svg" },
  { label: "Hoa", asset: "/stickers/album/flower.svg" },
  { label: "Mây", asset: "/stickers/album/cloud.svg" },
  { label: "Tia chớp", asset: "/stickers/album/bolt.svg" },
  { label: "Mèo", asset: "/stickers/album/cat.svg" },
  { label: "Nơ", asset: "/stickers/album/bow.svg" },
  { label: "Máy ảnh", asset: "/stickers/album/camera.svg" },
] as const;

/** The app's own fonts first: those look the same on every device. */
export const FONTS = [
  { label: "Tròn", value: '"Paytone One", sans-serif' },
  { label: "Thường", value: '"Be Vietnam Pro", sans-serif' },
  { label: "Có chân", value: '"Times New Roman", serif' },
  { label: "Viết tay", value: "cursive" },
] as const;

/** Drawn into the picture, so not design tokens: they must not change with dark mode. */
export const TEXT_COLORS = [
  { label: "Đen", value: "black" },
  { label: "Trắng", value: "white" },
  { label: "Đỏ", value: "crimson" },
  { label: "Xanh", value: "royalblue" },
] as const;

export const MAX_TEXT_LENGTH = 60;

/** New decor starts near the middle, a bit further each time so that it does not hide the last. */
function start({ frame, decor }: StripDoc) {
  const step = (decor.length % 6) * frame.width * 0.06;
  return {
    id: crypto.randomUUID(),
    x: frame.width / 2 + step,
    y: frame.height / 2 + step,
    rotation: 0,
  };
}

export function newText(doc: StripDoc): StripDecor {
  return {
    ...start(doc),
    kind: "text",
    value: "Hôm nay vui ghê",
    font: FONTS[0].value,
    size: doc.frame.width * 0.08,
    color: TEXT_COLORS[0].value,
  };
}

export function newSticker(doc: StripDoc, asset: string): StripDecor {
  return { ...start(doc), kind: "sticker", asset, scale: (doc.frame.width * 0.25) / 200 };
}

/** The change that makes decor larger or smaller. */
export function resized(item: StripDecor, factor: number) {
  return item.kind === "text" ? { size: item.size * factor } : { scale: item.scale * factor };
}
