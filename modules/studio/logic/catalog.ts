import { translate } from "@/core/i18n/translate";
import type { StripDecor, StripDoc } from "@/modules/strip";

/** Built-in stickers, in public/stickers. Themes bring their own. */
export const STICKERS = [
  { label: translate("studio.catalog.stickers.heart"), asset: "/stickers/album/heart.svg" },
  { label: translate("studio.catalog.stickers.star"), asset: "/stickers/album/star.svg" },
  { label: translate("studio.catalog.stickers.sparkle"), asset: "/stickers/album/sparkle.svg" },
  { label: translate("studio.catalog.stickers.smile"), asset: "/stickers/album/smile.svg" },
  { label: translate("studio.catalog.stickers.crown"), asset: "/stickers/album/crown.svg" },
  { label: translate("studio.catalog.stickers.bubble"), asset: "/stickers/album/bubble.svg" },
  { label: translate("studio.catalog.stickers.flower"), asset: "/stickers/album/flower.svg" },
  { label: translate("studio.catalog.stickers.cloud"), asset: "/stickers/album/cloud.svg" },
  { label: translate("studio.catalog.stickers.bolt"), asset: "/stickers/album/bolt.svg" },
  { label: translate("studio.catalog.stickers.cat"), asset: "/stickers/album/cat.svg" },
  { label: translate("studio.catalog.stickers.bow"), asset: "/stickers/album/bow.svg" },
  { label: translate("studio.catalog.stickers.camera"), asset: "/stickers/album/camera.svg" },
] as const;

/** The app's own fonts first: those look the same on every device. */
export const FONTS = [
  { label: translate("studio.catalog.fonts.round"), value: '"Paytone One", sans-serif' },
  { label: translate("studio.catalog.fonts.plain"), value: '"Be Vietnam Pro", sans-serif' },
  { label: translate("studio.catalog.fonts.serif"), value: '"Times New Roman", serif' },
  { label: translate("studio.catalog.fonts.handwriting"), value: "cursive" },
] as const;

/** Drawn into the picture, so not design tokens: they must not change with dark mode. */
export const TEXT_COLORS = [
  { label: translate("studio.catalog.colors.black"), value: "black" },
  { label: translate("studio.catalog.colors.white"), value: "white" },
  { label: translate("studio.catalog.colors.red"), value: "crimson" },
  { label: translate("studio.catalog.colors.blue"), value: "royalblue" },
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
    value: translate("studio.catalog.defaultText"),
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
