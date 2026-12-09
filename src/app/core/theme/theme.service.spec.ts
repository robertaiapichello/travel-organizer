import { TestBed } from '@angular/core/testing';
import { THEME_ATTRIBUTE, THEME_BROWSER_COLORS, THEME_STORAGE_KEY } from './theme.constants';
import { ThemeService } from './theme.service';

/** A fake `(prefers-color-scheme: dark)` media query whose result can change. */
class FakeDarkQuery {
  private readonly listeners = new Set<(event: MediaQueryListEvent) => void>();
  constructor(public matches: boolean) {}
  addEventListener(_type: 'change', listener: (event: MediaQueryListEvent) => void) {
    this.listeners.add(listener);
  }
  removeEventListener(_type: 'change', listener: (event: MediaQueryListEvent) => void) {
    this.listeners.delete(listener);
  }
  change(matches: boolean) {
    this.matches = matches;
    this.listeners.forEach((listener) => listener({ matches } as MediaQueryListEvent));
  }
  get listenerCount() {
    return this.listeners.size;
  }
}

describe('ThemeService', () => {
  let query: FakeDarkQuery;
  let added: HTMLMetaElement[];

  function addMeta(attributes: Record<string, string>) {
    const meta = document.createElement('meta');
    Object.entries(attributes).forEach(([name, value]) => meta.setAttribute(name, value));
    document.head.append(meta);
    added.push(meta);
    return meta;
  }

  function stubMatchMedia(value: unknown) {
    Object.defineProperty(window, 'matchMedia', { configurable: true, value });
  }

  /** Creates the service and runs its effect (applying the theme to the document). */
  function create(): ThemeService {
    const service = TestBed.inject(ThemeService);
    TestBed.tick();
    return service;
  }

  const root = () => document.documentElement;
  let lightMeta: HTMLMetaElement;
  let darkMeta: HTMLMetaElement;
  let schemeMeta: HTMLMetaElement;

  const original = {
    matchMedia: Object.getOwnPropertyDescriptor(window, 'matchMedia'),
    localStorage: Object.getOwnPropertyDescriptor(window, 'localStorage'),
  };

  function restore(name: keyof typeof original) {
    const descriptor = original[name];
    if (descriptor) {
      Object.defineProperty(window, name, descriptor);
    } else {
      Reflect.deleteProperty(window, name);
    }
  }

  beforeEach(() => {
    added = [];
    localStorage.clear();
    query = new FakeDarkQuery(false);
    stubMatchMedia((media: string) => {
      expect(media).toBe('(prefers-color-scheme: dark)');
      return query;
    });
    lightMeta = addMeta({
      name: 'theme-color',
      content: THEME_BROWSER_COLORS.light,
      media: '(prefers-color-scheme: light)',
    });
    darkMeta = addMeta({
      name: 'theme-color',
      content: THEME_BROWSER_COLORS.dark,
      media: '(prefers-color-scheme: dark)',
    });
    schemeMeta = addMeta({ name: 'color-scheme', content: 'light dark' });
  });

  afterEach(() => {
    added.forEach((meta) => meta.remove());
    root().removeAttribute(THEME_ATTRIBUTE);
    // Back to jsdom's own window properties.
    restore('matchMedia');
    restore('localStorage');
    localStorage.clear();
  });

  it('defaults to auto and follows the system preference', () => {
    query.matches = true;
    const service = create();

    expect(service.mode()).toBe('auto');
    expect(service.resolved()).toBe('dark');
    expect(root().hasAttribute(THEME_ATTRIBUTE)).toBe(false);
    expect(lightMeta.content).toBe(THEME_BROWSER_COLORS.light);
    expect(darkMeta.content).toBe(THEME_BROWSER_COLORS.dark);
    expect(schemeMeta.content).toBe('light dark');
  });

  it('in auto, reacts when the system preference changes', () => {
    const service = create();
    expect(service.resolved()).toBe('light');

    query.change(true);
    expect(service.resolved()).toBe('dark');
    query.change(false);
    expect(service.resolved()).toBe('light');
  });

  it('an explicit choice wins over the system preference and is applied to the page', () => {
    query.matches = true;
    const service = create();

    service.setMode('light');
    TestBed.tick();

    expect(service.resolved()).toBe('light');
    expect(root().getAttribute(THEME_ATTRIBUTE)).toBe('light');
    expect(lightMeta.content).toBe(THEME_BROWSER_COLORS.light);
    expect(darkMeta.content).toBe(THEME_BROWSER_COLORS.light);
    expect(schemeMeta.content).toBe('light');

    query.change(false);
    query.change(true);
    expect(service.resolved()).toBe('light');

    service.setMode('auto');
    TestBed.tick();
    expect(service.resolved()).toBe('dark');
    expect(root().hasAttribute(THEME_ATTRIBUTE)).toBe(false);
    expect(darkMeta.content).toBe(THEME_BROWSER_COLORS.dark);
    expect(schemeMeta.content).toBe('light dark');
  });

  it('persists the choice and restores it', () => {
    create().setMode('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

    TestBed.resetTestingModule();
    const restored = create();
    expect(restored.mode()).toBe('dark');
    expect(restored.resolved()).toBe('dark');
    expect(root().getAttribute(THEME_ATTRIBUTE)).toBe('dark');
  });

  it.each(['sepia', '', 'AUTO', '{"mode":"dark"}'])(
    'falls back to auto for an invalid stored value (%j)',
    (stored) => {
      localStorage.setItem(THEME_STORAGE_KEY, stored);
      expect(create().mode()).toBe('auto');
    },
  );

  it('does not throw when storage is unavailable', () => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('Storage is disabled', 'SecurityError');
      },
    });
    const service = create();
    expect(service.mode()).toBe('auto');

    expect(() => service.setMode('dark')).not.toThrow();
    TestBed.tick();
    expect(service.resolved()).toBe('dark');
  });

  it('works without matchMedia (light, like the CSS default)', () => {
    stubMatchMedia(undefined);
    expect(create().resolved()).toBe('light');
  });

  it('cycles auto → light → dark → auto', () => {
    const service = create();
    const seen = [service.mode()];
    for (let i = 0; i < 3; i++) {
      service.cycle();
      seen.push(service.mode());
    }
    expect(seen).toEqual(['auto', 'light', 'dark', 'auto']);
  });

  it('stops listening to the system preference when destroyed', () => {
    create();
    expect(query.listenerCount).toBe(1);
    TestBed.resetTestingModule();
    expect(query.listenerCount).toBe(0);
  });
});
