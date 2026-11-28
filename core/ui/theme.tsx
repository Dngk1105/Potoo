"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { Button, type ButtonProps } from "./button";
import { cn } from "./utils";

export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "potoo-theme";

// Inline bootstrap script placed in <head> to apply the persisted or system theme
// before first paint and prevent a light/dark flash.
export const THEME_INIT_SCRIPT = `(function(){try{var k="${THEME_STORAGE_KEY}";var s=window.localStorage.getItem(k);var t=s==="dark"||s==="light"?s:(window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");var r=document.documentElement;r.classList.toggle("dark",t==="dark");r.style.colorScheme=t;}catch(e){}})();`;

type ThemeListener = () => void;

let currentTheme: Theme = "light";
const themeListeners = new Set<ThemeListener>();

function emitThemeChange(): void {
  for (const listener of themeListeners) {
    listener();
  }
}

function subscribeTheme(listener: ThemeListener): () => void {
  themeListeners.add(listener);
  return () => {
    themeListeners.delete(listener);
  };
}

function getThemeSnapshot(): Theme {
  return currentTheme;
}

export function readStoredTheme(storage?: Pick<Storage, "getItem"> | null): Theme | null {
  try {
    const target =
      storage !== undefined ? storage : typeof window !== "undefined" ? window.localStorage : null;
    const raw = target?.getItem(THEME_STORAGE_KEY);
    return raw === "dark" || raw === "light" ? raw : null;
  } catch {
    return null;
  }
}

export function resolveClientTheme(defaultTheme: Theme = "light"): Theme {
  const stored = readStoredTheme();
  if (stored) {
    return stored;
  }
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  if (typeof document !== "undefined" && document.documentElement.classList.contains("dark")) {
    return "dark";
  }
  return defaultTheme;
}

export function applyThemeToDocument(theme: Theme, root?: HTMLElement | null): void {
  const target =
    root !== undefined ? root : typeof document !== "undefined" ? document.documentElement : null;
  if (!target) {
    return;
  }
  target.classList.toggle("dark", theme === "dark");
  target.style.colorScheme = theme;
}

function persistTheme(theme: Theme): void {
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    }
  } catch {
    // Ignore storage failures in restricted browsing modes.
  }
}

export function setTheme(theme: Theme, options?: { persist?: boolean }): void {
  const shouldPersist = options?.persist ?? true;
  if (shouldPersist) {
    persistTheme(theme);
  }
  applyThemeToDocument(theme);
  if (currentTheme !== theme) {
    currentTheme = theme;
    emitThemeChange();
  }
}

export function toggleTheme(): Theme {
  const next: Theme = currentTheme === "dark" ? "light" : "dark";
  setTheme(next);
  return next;
}

export interface ThemeContextValue {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => Theme;
}

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

export interface ThemeProviderProps {
  children: React.ReactNode;
  defaultTheme?: Theme;
}

function ThemeProvider({ children, defaultTheme = "light" }: ThemeProviderProps) {
  const getServerSnapshot = React.useCallback(() => defaultTheme, [defaultTheme]);
  const theme = React.useSyncExternalStore(subscribeTheme, getThemeSnapshot, getServerSnapshot);

  React.useEffect(() => {
    const initial = resolveClientTheme(defaultTheme);
    setTheme(initial, { persist: false });

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== THEME_STORAGE_KEY) {
        return;
      }
      if (event.newValue === "dark" || event.newValue === "light") {
        setTheme(event.newValue, { persist: false });
      } else {
        setTheme(resolveClientTheme(defaultTheme), { persist: false });
      }
    };

    const mediaQuery =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: dark)")
        : null;

    const handleSystemChange = (event: MediaQueryListEvent) => {
      if (readStoredTheme() !== null) {
        return;
      }
      setTheme(event.matches ? "dark" : "light", { persist: false });
    };

    window.addEventListener("storage", handleStorage);
    mediaQuery?.addEventListener?.("change", handleSystemChange);

    return () => {
      window.removeEventListener("storage", handleStorage);
      mediaQuery?.removeEventListener?.("change", handleSystemChange);
    };
  }, [defaultTheme]);

  const value = React.useMemo<ThemeContextValue>(
    () => ({
      theme,
      setTheme: (nextTheme: Theme) => setTheme(nextTheme),
      toggleTheme,
    }),
    [theme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

function useTheme(): ThemeContextValue {
  const context = React.useContext(ThemeContext);
  const storeTheme = React.useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    () => "light" as Theme,
  );

  if (context) {
    return context;
  }

  return {
    theme: storeTheme,
    setTheme: (nextTheme: Theme) => setTheme(nextTheme),
    toggleTheme,
  };
}

export type ThemeToggleProps = Omit<ButtonProps, "children"> & {
  showLabel?: boolean;
};

function ThemeToggle({
  className,
  showLabel = false,
  variant = "ghost",
  size,
  onClick,
  ...props
}: ThemeToggleProps) {
  const { theme, toggleTheme: handleToggle } = useTheme();
  const isDark = theme === "dark";
  const label = isDark ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối";
  const displayLabel = isDark ? "Chế độ sáng" : "Chế độ tối";

  return (
    <Button
      data-slot="theme-toggle"
      data-theme={theme}
      variant={variant}
      size={size ?? (showLabel ? "default" : "icon")}
      aria-label={label}
      aria-pressed={isDark}
      title={label}
      className={cn(showLabel && "justify-start", className)}
      onClick={(event) => {
        handleToggle();
        onClick?.(event);
      }}
      {...props}
    >
      {isDark ? (
        <Sun className="size-5" aria-hidden="true" />
      ) : (
        <Moon className="size-5" aria-hidden="true" />
      )}
      {showLabel ? <span>{displayLabel}</span> : null}
    </Button>
  );
}

export { ThemeProvider, ThemeToggle, useTheme };
