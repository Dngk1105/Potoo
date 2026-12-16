import type { SlotScene, StripDecor, StripDoc } from "@/modules/strip";
import { isFxShape, type FxLook } from "@/core/fx";

/** A short sound: oscillator shape and pitches in hertz. */
export type ThemeSound = {
  wave: "sine" | "square" | "sawtooth" | "triangle";
  /** Each second of the countdown. */
  tick: number;
  /** The photo is taken. */
  shot: number;
};

/** For a booth without a theme. */
export const PLAIN_SOUND: ThemeSound = { wave: "sine", tick: 660, shot: 990 };

/**
 * The parts of a theme. Pictures are paths as in strips; filters and accessories are names from
 * modules/effects.
 */
/** What a theme shows on the screen, never in the photo. */
export type ThemeFx = {
  look: FxLook;
  /** Shapes drifting across the room at the "full" level; 0 for none. */
  ambient: number;
  /** Shapes in a shower, such as when a photo is taken. */
  burst: number;
};

/** For a booth without a theme, and for a theme written before version 2. */
export const PLAIN_FX: ThemeFx = {
  look: {
    shapes: ["star", "heart", "ribbon", "dot", "ring"],
    colors: ["#c82832", "#ffb800", "#2d55dc", "#00796b"],
  },
  ambient: 0,
  burst: 24,
};

export type ThemeManifest = {
  /** 2 adds `colorsDark` and `fx`; a 1 still reads. */
  version: 1 | 2;
  /** One sentence to introduce the booth with. */
  pitch: string;
  /** Ids of its frames. */
  frames: string[];
  /** Scenes for "shared" mode; slots take turns. */
  scenes: SlotScene[];
  filters: string[];
  stickers: string[];
  accessories: string[];
  /** Values for the color tokens in app/globals.css, by name. */
  colors: Record<string, string>;
  /** The same for dark mode; without it dark mode keeps `colors`. */
  colorsDark?: Record<string, string>;
  fx?: ThemeFx;
  poses: string[];
  sound: ThemeSound;
  /** Written on every strip to start with. */
  text: { value: string; font: string; color: string };
  countdown: "plain" | "bounce";
};

export type Theme = { id: string; name: string; manifest: ThemeManifest };

/** Safe, save and destroy keep one meaning in every theme, so a theme cannot repaint them. */
const KEPT = ["ready", "destructive"];

/** What the room shows: the uncommitted preview if set, otherwise the room's committed theme.
 * `undefined` means no preview (follow committed room theme), while `null` explicitly previews "no theme". */
export function displayedThemeId(
  committed: string | null,
  preview: string | null | undefined,
): string | null {
  return preview !== undefined ? preview : committed;
}

/** The token values a theme sets, for light or dark mode. */
export function themeColors(theme: Theme | null, dark: boolean): Record<string, string> {
  if (!theme) return {};
  const { colors, colorsDark } = theme.manifest;
  const chosen = dark ? (colorsDark ?? colors) : colors;
  return Object.fromEntries(
    Object.entries(chosen).filter(([name]) => !KEPT.some((kept) => name.startsWith(kept))),
  );
}

/** A manifest from the database. Effects with no shape this app can draw are dropped. */
export function readManifest(raw: unknown): ThemeManifest {
  const manifest = raw as ThemeManifest;
  const fx = manifest.fx;
  if (!fx) return manifest;
  const shapes = Array.isArray(fx.look?.shapes) ? fx.look.shapes.filter(isFxShape) : [];
  const colors = Array.isArray(fx.look?.colors) ? fx.look.colors : [];
  if (shapes.length === 0 || colors.length === 0) return { ...manifest, fx: undefined };
  return {
    ...manifest,
    fx: {
      look: { shapes, colors },
      ambient: Number(fx.ambient) || 0,
      burst: Number(fx.burst) || 0,
    },
  };
}

export const themeFx = (theme: Theme | null): ThemeFx => theme?.manifest.fx ?? PLAIN_FX;

/** Words in the empty space below the last slot. Afterwards they are text like any. */
function footText({ frame }: StripDoc, text: ThemeManifest["text"], id: string): StripDecor {
  const bottom = Math.max(...frame.slots.map(({ y, height }) => y + height));
  const space = frame.height - bottom;
  return {
    id,
    kind: "text",
    value: text.value,
    font: text.font,
    color: text.color,
    size: Math.min(
      Math.max(frame.width * 0.04, Math.min(space * 0.35, frame.width * 0.07)),
      // A letter is a bit over half as wide as it is high.
      (frame.width * 0.9) / (text.value.length * 0.55),
    ),
    x: frame.width / 2,
    y: frame.height - space / 2,
    rotation: 0,
  };
}

/** On a strip without a theme. The app's own font, so the same on every device. */
const PLAIN_TEXT = { font: '"Be Vietnam Pro", sans-serif', color: "black" };

/** Whether there is an empty foot: below the slots, and no picture of the frame over it. */
function hasFoot({ frame }: StripDoc): boolean {
  const bottom = Math.max(...frame.slots.map(({ y, height }) => y + height));
  return !frame.overlay && frame.height - bottom >= frame.width * 0.08;
}

/** A new draft without a theme: the name of the room and the day, where the frame leaves space. */
export function withCaption(doc: StripDoc, roomName: string, day: string): StripDoc {
  if (!hasFoot(doc)) return doc;
  const value = [roomName, day].filter(Boolean).join(" · ");
  return { ...doc, decor: [...doc.decor, footText(doc, { ...PLAIN_TEXT, value }, "caption")] };
}

/** A new draft as the theme wants it, with the name of the room next to the theme's words. */
export function withTheme(doc: StripDoc, theme: ThemeManifest, roomName = ""): StripDoc {
  const { scenes } = theme;
  const value = [theme.text.value, roomName].filter(Boolean).join(" · ");
  return {
    ...doc,
    decor: [...doc.decor, footText(doc, { ...theme.text, value }, "theme-text")],
    slots:
      doc.mode === "shared" && scenes.length > 0
        ? doc.slots.map((slot) => ({ ...slot, scene: scenes[slot.index % scenes.length]! }))
        : doc.slots,
  };
}
