import { computed, DestroyRef, DOCUMENT, effect, inject, Injectable, signal } from '@angular/core';
import {
  DEFAULT_THEME_MODE,
  isThemeMode,
  nextThemeMode,
  type ResolvedTheme,
  THEME_ATTRIBUTE,
  THEME_BROWSER_COLORS,
  THEME_STORAGE_KEY,
  type ThemeMode,
} from './theme.constants';

const DARK_QUERY = '(prefers-color-scheme: dark)';

/**
 * Colour theme: 'auto' (default) follows prefers-color-scheme and its changes; 'light'
 * and 'dark' force one. The choice is kept in localStorage; the early script in
 * index.html applies it before first paint, this service keeps <html data-theme> and
 * <meta name="theme-color"> in step afterwards. Storage or matchMedia being
 * unavailable never throws: the theme then follows the defaults.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly view = this.document.defaultView;

  private readonly _mode = signal<ThemeMode>(this.readStoredMode());
  /** The user's choice. */
  readonly mode = this._mode.asReadonly();

  private readonly systemDark = signal(false);

  /** The theme shown: the explicit choice, else the system preference. */
  readonly resolved = computed<ResolvedTheme>(() => {
    const mode = this._mode();
    if (mode !== 'auto') {
      return mode;
    }
    return this.systemDark() ? 'dark' : 'light';
  });

  constructor() {
    this.watchSystemPreference();
    effect(() => this.apply(this._mode(), this.resolved()));
  }

  setMode(mode: ThemeMode): void {
    this._mode.set(mode);
    try {
      this.view?.localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // Storage disabled or full: the choice lasts for this session only.
    }
  }

  /** Next mode of the toggle: auto → light → dark → auto. */
  cycle(): void {
    this.setMode(nextThemeMode(this._mode()));
  }

  private readStoredMode(): ThemeMode {
    try {
      const stored = this.view?.localStorage.getItem(THEME_STORAGE_KEY);
      return isThemeMode(stored) ? stored : DEFAULT_THEME_MODE;
    } catch {
      return DEFAULT_THEME_MODE;
    }
  }

  private watchSystemPreference(): void {
    let query: MediaQueryList | undefined;
    try {
      query = this.view?.matchMedia?.(DARK_QUERY);
    } catch {
      query = undefined;
    }
    if (!query) {
      return;
    }
    this.systemDark.set(query.matches);
    const onChange = (event: MediaQueryListEvent) => this.systemDark.set(event.matches);
    query.addEventListener?.('change', onChange);
    inject(DestroyRef).onDestroy(() => query.removeEventListener?.('change', onChange));
  }

  /**
   * Forced theme: data-theme on <html> (CSS sets color-scheme from it), every
   * theme-color meta set to its background and the color-scheme meta to the theme.
   * Auto: no attribute, each theme-color meta back to the colour of its own media
   * query (the browser picks) and color-scheme "light dark".
   */
  private apply(mode: ThemeMode, resolved: ResolvedTheme): void {
    const root = this.document.documentElement;
    if (mode === 'auto') {
      root.removeAttribute(THEME_ATTRIBUTE);
    } else {
      root.setAttribute(THEME_ATTRIBUTE, mode);
    }
    for (const meta of this.document.querySelectorAll<HTMLMetaElement>(
      'meta[name="theme-color"]',
    )) {
      const media = meta.getAttribute('media') ?? '';
      const own: ResolvedTheme = media.includes('dark') ? 'dark' : 'light';
      meta.content = THEME_BROWSER_COLORS[mode === 'auto' ? own : resolved];
    }
    this.document
      .querySelector<HTMLMetaElement>('meta[name="color-scheme"]')
      ?.setAttribute('content', mode === 'auto' ? 'light dark' : mode);
  }
}
