/** How much decoration this device shows. Each person chooses for their own device. */
export type FxLevel = "lite" | "partial" | "full";

const FX_LEVELS: readonly FxLevel[] = ["lite", "partial", "full"];

export const FX_STORAGE_KEY = "potoo-fx";

/** The button goes round: lite, partial, full, lite. */
export const nextFxLevel = (level: FxLevel): FxLevel =>
  FX_LEVELS[(FX_LEVELS.indexOf(level) + 1) % FX_LEVELS.length]!;

export const isFxLevel = (value: unknown): value is FxLevel => FX_LEVELS.includes(value as FxLevel);

/** A choice the person made wins; without one, reduced motion means lite and otherwise full. */
export const startingFxLevel = (stored: unknown, reducedMotion: boolean): FxLevel => {
  if (isFxLevel(stored)) return stored;
  return reducedMotion ? "lite" : "full";
};

/** What each level draws. */
export const FX_ALLOWS = {
  lite: { ambient: false, showers: false, share: 0, maxParticles: 0 },
  partial: { ambient: false, showers: true, share: 0.5, maxParticles: 80 },
  full: { ambient: true, showers: true, share: 1, maxParticles: 260 },
} as const satisfies Record<
  FxLevel,
  { ambient: boolean; showers: boolean; share: number; maxParticles: number }
>;
