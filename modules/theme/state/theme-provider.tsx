"use client";

import * as React from "react";
import { addThemeLook, useFx } from "@/core/fx";
import { useTheme as useColorScheme } from "@/core/ui";
import { fetchThemes } from "../data/themes";
import { themeColors, type Theme } from "../logic/theme";
import { browserClient } from "./browser-client";

type ThemeState = {
  /** Every theme there is; null until known. */
  themes: readonly Theme[] | null;
  /** The theme of this room. */
  theme: Theme | null;
  /** The room has a theme, but it is not here yet. */
  loading: boolean;
};

const ThemeContext = React.createContext<ThemeState>({
  themes: null,
  theme: null,
  loading: false,
});

/** The room's theme. Outside a room there is none. */
export const useTheme = (): ThemeState => React.useContext(ThemeContext);

export type ThemeProviderProps = { themeId: string | null; children: React.ReactNode };

/** Gives everything inside the theme and its colors. */
export function ThemeProvider({ themeId, children }: ThemeProviderProps) {
  const [themes, setThemes] = React.useState<readonly Theme[] | null>(null);
  const [failed, setFailed] = React.useState(false);
  const theme = themes?.find(({ id }) => id === themeId) ?? null;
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
    () => ({ themes, theme, loading: themeId !== null && themes === null && !failed }),
    [themes, theme, themeId, failed],
  );
  const dark = useColorScheme().theme === "dark";
  const colors = React.useMemo(
    () =>
      Object.fromEntries(
        Object.entries(themeColors(theme, dark)).map(([name, color]) => [`--${name}`, color]),
      ),
    [theme, dark],
  );
  const { setAmbient } = useFx();
  const fx = theme?.manifest.fx;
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
        data-theme={theme?.name}
        style={colors}
        className="flex flex-1 flex-col bg-background text-foreground"
      >
        {children}
      </div>
    </ThemeContext.Provider>
  );
}
