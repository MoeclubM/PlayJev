import type { ThemeMode } from "@playjev/core";

/** Storage key of the zustand persist blob that carries `theme`. */
export const THEME_STORAGE_KEY = "playjev.settings.v1";
/** Marker attribute used by CSS and by the anti-flash script in index.html. */
export const THEME_ATTR = "data-theme";
/** Set for one frame around a theme flip to suppress color transitions. */
const NO_TRANSITION_ATTR = "data-theme-no-transition";

const QUERY = "(prefers-color-scheme: dark)";

function systemPrefersDark(): boolean {
  return typeof window !== "undefined" && window.matchMedia(QUERY).matches;
}

/** The theme actually rendered for a mode ("auto" resolves against the OS). */
export function resolveTheme(mode: ThemeMode): "light" | "dark" {
  if (mode === "dark") return "dark";
  if (mode === "light") return "light";
  return systemPrefersDark() ? "dark" : "light";
}

/** Stamp the resolved theme on <html>; Tailwind's `dark:` variant keys off this. */
export function applyTheme(mode: ThemeMode): void {
  const resolved = resolveTheme(mode);
  const root = document.documentElement;
  // Color transitions (transition-colors on buttons, tabs, …) would otherwise
  // animate the whole flip and can stall under a throttled clock, leaving some
  // elements on the old palette. Suppress transitions for the flip frame.
  root.setAttribute(NO_TRANSITION_ATTR, "");
  root.setAttribute(THEME_ATTR, resolved);
  root.style.colorScheme = resolved;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => root.removeAttribute(NO_TRANSITION_ATTR));
  });
}

/**
 * Keep the document in sync with the chosen mode and, while the mode is "auto",
 * with live OS changes. Returns the unsubscribe function.
 */
export function watchTheme(mode: ThemeMode): () => void {
  applyTheme(mode);
  if (mode !== "auto" || typeof window === "undefined") return () => {};
  const media = window.matchMedia(QUERY);
  const onChange = () => applyTheme("auto");
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

/**
 * Read the persisted mode before zustand rehydrates, so the first paint already
 * has the right colors. Mirrors the store's migrate() defaults.
 */
export function readPersistedTheme(): ThemeMode {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return "auto";
    const parsed = JSON.parse(raw) as { state?: { theme?: string } } | null;
    const value = parsed?.state?.theme;
    if (value === "light" || value === "dark" || value === "auto") return value;
  } catch {
    // Corrupt or unavailable storage: fall back to auto rather than failing boot.
  }
  return "auto";
}
