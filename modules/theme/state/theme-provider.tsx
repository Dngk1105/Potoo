"use client";

import * as React from "react";
import { addThemeLook, useFx } from "@/core/fx";
import { useTheme as useColorScheme } from "@/core/ui";
import { fetchThemes } from "../data/themes";
import { displayedThemeId, themeColors, type Theme } from "../logic/theme";
import { browserClient } from "./browser-client";

type ThemeState = {
  /** Every theme there is; null until known. */
  themes: readonly Theme[] | null;
  /** The theme of this room. */
  theme: Theme | null;
  /** The room has a theme, but it is not here yet. */
  loading: boolean;
  /** Temporarily show another theme's colors, effects and ripple; undefined returns to the room's theme. */
  previewTheme: (themeId: string | null | undefined) => void;
};

const ThemeContext = React.createContext<ThemeState>({
  themes: null,
  theme: null,
  loading: false,
  previewTheme: () => {},
});

/** The room's theme. Outside a room there is none. */
export const useTheme = (): ThemeState => React.useContext(ThemeContext);

export type ThemeProviderProps = { themeId: string | null; children: React.ReactNode };

/** A colored ring that sweeps the room when the host picks another theme; not on the first load. */
function ThemeRipple({ themeId }: { themeId: string | null }) {
  const [seen, setSeen] = React.useState(themeId);
  const [wave, setWave] = React.useState(0);
  const [playing, setPlaying] = React.useState(false);
  if (seen !== themeId) {
    setSeen(themeId);
    setWave(wave + 1);
    setPlaying(true);
  }
  if (!playing) return null;
  return (
    <div
      key={wave}
      aria-hidden="true"
      data-slot="theme-ripple"
      // Gone once played, so that no full-screen layer stays behind.
      onAnimationEnd={() => setPlaying(false)}
      className="pointer-events-none fixed left-1/2 top-1/2 z-30 size-[250vmax] -translate-x-1/2 -translate-y-1/2 animate-theme-ripple rounded-full bg-primary opacity-0 motion-reduce:hidden"
    />
  );
}

/** Gives everything inside the theme and its colors. */
export function ThemeProvider({ themeId, children }: ThemeProviderProps) {
  const [themes, setThemes] = React.useState<readonly Theme[] | null>(null);
  const [failed, setFailed] = React.useState(false);
  const [previewId, setPreviewId] = React.useState<string | null | undefined>(undefined);
  const theme = themes?.find(({ id }) => id === themeId) ?? null;
  const shownId = displayedThemeId(themeId, previewId);
  const shown = themes?.find(({ id }) => id === shownId) ?? null;
  // Also asks again after a failure, once the host chooses a theme.
  const wanted = themes === null && (themeId !== null || !failed);

  React.useEffect(() => {
    if (!wanted) return;
    let stopped = false;
    fetchThemes(browserClient())
      .then((loaded) => !stopped && setThemes(loaded))
      .catch(() => !stopped && setFailed(true));
    return () => {
      stopped = true;
    };
  }, [wanted]);

  const value = React.useMemo(
    () => ({
      themes,
      theme,
      loading: themeId !== null && themes === null && !failed,
      previewTheme: setPreviewId,
    }),
    [themes, theme, themeId, failed],
  );
  const dark = useColorScheme().theme === "dark";
  const colors = React.useMemo(
    () =>
      Object.fromEntries(
        Object.entries(themeColors(shown, dark)).map(([name, color]) => [`--${name}`, color]),
      ),
    [shown, dark],
  );
  const { setAmbient } = useFx();
  const fx = shown?.manifest.fx;
  React.useEffect(() => (fx ? addThemeLook(fx.look) : undefined), [fx]);
  React.useEffect(() => {
    if (!fx?.ambient) return;
    setAmbient({ ...fx.look, count: fx.ambient });
    return () => setAmbient(null);
  }, [fx, setAmbient]);
  // Dialogs and toasts are drawn outside this component, so the colors go on the page too.
  React.useEffect(() => {
    const root = document.documentElement;
    const names = Object.keys(colors);
    for (const name of names) root.style.setProperty(name, colors[name]!);
    return () => names.forEach((name) => root.style.removeProperty(name));
  }, [colors]);
  return (
    <ThemeContext.Provider value={value}>
      <div
        data-slot="theme"
        data-theme={shown?.name}
        style={colors}
        className="flex flex-1 flex-col bg-background text-foreground"
      >
        <ThemeRipple themeId={shownId} />
        {children}
      </div>
    </ThemeContext.Provider>
  );
}
