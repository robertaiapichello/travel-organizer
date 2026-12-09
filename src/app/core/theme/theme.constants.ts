/** Colour theme chosen by the user: follow the system (default), or force one. */
export type ThemeMode = 'auto' | 'light' | 'dark';

/** The theme actually shown. */
export type ResolvedTheme = Exclude<ThemeMode, 'auto'>;

/** Toggle order: auto → light → dark → auto. */
export const THEME_MODES: readonly ThemeMode[] = ['auto', 'light', 'dark'];

export const DEFAULT_THEME_MODE: ThemeMode = 'auto';

/**
 * localStorage key of the chosen mode. The early script in src/index.html reads it
 * before first paint: keep the two in sync (a unit test checks it).
 */
export const THEME_STORAGE_KEY = 'travel-organizer.theme';

/**
 * Browser chrome colour of each theme (<meta name="theme-color">, PWA manifest): the app
 * toolbar's deep green in both themes, so the status bar runs into it. Same values as
 * `toolbar-bg` in src/theme/_tokens.scss, index.html and manifest.webmanifest: a unit
 * test keeps them in sync. Kept per theme so they can differ again.
 */
export const THEME_BROWSER_COLORS: Readonly<Record<ResolvedTheme, string>> = {
  light: '#06392c',
  dark: '#06392c',
};

/** The data attribute on <html> that forces a theme (absent: auto). */
export const THEME_ATTRIBUTE = 'data-theme';

export function isThemeMode(value: unknown): value is ThemeMode {
  return typeof value === 'string' && (THEME_MODES as readonly string[]).includes(value);
}

/** The mode after `mode` in the toggle order (auto → light → dark → auto). */
export function nextThemeMode(mode: ThemeMode): ThemeMode {
  return THEME_MODES[(THEME_MODES.indexOf(mode) + 1) % THEME_MODES.length];
}
