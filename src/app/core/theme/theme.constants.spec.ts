/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { contrastRatio, TEXT_CONTRAST, UI_CONTRAST } from './contrast.util';
import {
  isThemeMode,
  type ResolvedTheme,
  THEME_BROWSER_COLORS,
  THEME_STORAGE_KEY,
} from './theme.constants';

const THEMES: readonly ResolvedTheme[] = ['light', 'dark'];

/**
 * Reads the `name: (light: #rrggbb, dark: #rrggbb)` entries of src/theme/_tokens.scss
 * (8-digit hex, with alpha, for decorative tokens).
 */
function readTokens(): Record<ResolvedTheme, Record<string, string>> {
  const scss = readFileSync('src/theme/_tokens.scss', 'utf8');
  const tokens: Record<ResolvedTheme, Record<string, string>> = { light: {}, dark: {} };
  for (const [, name, light, dark] of scss.matchAll(
    /^\s*([a-z-]+): \(\s*light: (#[0-9a-f]{6}(?:[0-9a-f]{2})?),\s*dark: (#[0-9a-f]{6}(?:[0-9a-f]{2})?),?\s*\)/gm,
  )) {
    tokens.light[name] = light;
    tokens.dark[name] = dark;
  }
  return tokens;
}

const tokens = readTokens();

/**
 * Every foreground/background pair the UI paints, with its WCAG minimum: 4.5:1 for
 * text, 3:1 for UI components (control outlines, icons, focus ring, filled buttons'
 * edges). `border` is a decorative hairline next to identifying text: not listed.
 */
const PAIRS: readonly (readonly [fg: string, bg: string, min: number])[] = [
  ...['bg', 'surface', 'surface-raised', 'surface-hover'].flatMap((bg) => [
    ['ink', bg, TEXT_CONTRAST] as const,
    ['muted', bg, TEXT_CONTRAST] as const,
    ['icon', bg, UI_CONTRAST] as const,
  ]),
  ...['bg', 'surface', 'surface-raised'].flatMap((bg) => [
    ['error', bg, TEXT_CONTRAST] as const,
    ['warning', bg, TEXT_CONTRAST] as const,
    ['outline', bg, UI_CONTRAST] as const,
    ['focus', bg, UI_CONTRAST] as const,
  ]),
  ['on-secondary', 'secondary', TEXT_CONTRAST],
  ['on-accent', 'accent', TEXT_CONTRAST],
  ['on-primary', 'primary', TEXT_CONTRAST],
  ['accent-ink', 'highlight', TEXT_CONTRAST],
  ['accent-ink', 'surface', TEXT_CONTRAST],
  ['accent-ink', 'bg', UI_CONTRAST],
  ['inverse-ink', 'inverse-surface', TEXT_CONTRAST],
  ['inverse-action', 'inverse-surface', TEXT_CONTRAST],
  ['on-error', 'error', TEXT_CONTRAST],
  ['on-error-container', 'error-container', TEXT_CONTRAST],
  ['primary', 'bg', UI_CONTRAST],
  ['primary', 'surface', UI_CONTRAST],
  ['on-primary', 'primary-hover', TEXT_CONTRAST],
  ['on-secondary', 'secondary', TEXT_CONTRAST],
  ['on-toolbar', 'toolbar-bg', TEXT_CONTRAST],
  ['on-toolbar', 'toolbar-hover', TEXT_CONTRAST],
  ['toolbar-icon', 'toolbar-bg', UI_CONTRAST],
  ['toolbar-icon', 'toolbar-hover', UI_CONTRAST],
  ['toolbar-focus', 'toolbar-bg', UI_CONTRAST],
];

/**
 * Dark-only pairs: lavender (secondary) and lime (accent) are also used as text and icon
 * colours on the graphite surfaces. In light they are only fills.
 */
const DARK_PAIRS: readonly (readonly [fg: string, bg: string, min: number])[] = [
  ...['bg', 'surface', 'surface-raised', 'surface-hover'].flatMap((bg) => [
    ['secondary', bg, TEXT_CONTRAST] as const,
    ['accent', bg, TEXT_CONTRAST] as const,
    ['outline', bg, UI_CONTRAST] as const,
  ]),
];

describe('theme tokens', () => {
  it('reads every token of src/theme/_tokens.scss', () => {
    expect(Object.keys(tokens.light).length).toBeGreaterThan(25);
    expect(Object.keys(tokens.dark)).toEqual(Object.keys(tokens.light));
    for (const [fg, bg] of PAIRS) {
      expect(tokens.light, `unknown token ${fg}`).toHaveProperty([fg]);
      expect(tokens.light, `unknown token ${bg}`).toHaveProperty([bg]);
    }
  });

  describe.each(THEMES)('%s theme contrast (WCAG AA)', (theme) => {
    it.each(PAIRS.map(([fg, bg, min]) => [`${fg} on ${bg}`, fg, bg, min] as const))(
      '%s',
      (_name, fg, bg, min) => {
        const ratio = contrastRatio(tokens[theme][fg], tokens[theme][bg]);
        expect(ratio, `${fg} on ${bg}: ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(min);
      },
    );
  });

  describe('dark-only contrast (WCAG AA)', () => {
    it.each(DARK_PAIRS.map(([fg, bg, min]) => [`${fg} on ${bg}`, fg, bg, min] as const))(
      '%s',
      (_name, fg, bg, min) => {
        const ratio = contrastRatio(tokens.dark[fg], tokens.dark[bg]);
        expect(ratio, `${fg} on ${bg}: ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(min);
      },
    );
  });

  it('dark theme: graphite surfaces, brand green only on the toolbar and as text', () => {
    const dark = tokens.dark;
    expect([dark['bg'], dark['surface'], dark['surface-raised']]).toEqual([
      '#121a18',
      '#1b2623',
      '#222f2b',
    ]);
    expect([dark['ink'], dark['muted']]).toEqual(['#f3efe6', '#a9b8b2']);
    expect(dark['border']).toBe('#cdb9ff3b'); // lavender at 23%
    expect([dark['secondary'], dark['accent'], dark['primary']]).toEqual([
      '#cdb9ff',
      '#e6ff3a',
      '#e6ff3a',
    ]);
    const surfaces = [
      'bg',
      'surface',
      'surface-raised',
      'surface-hover',
      'highlight',
      'inverse-surface',
      'scrim',
    ];
    for (const role of surfaces) {
      expect(['#06392c', '#0b4636'], role).not.toContain(dark[role]);
    }
  });

  it('keeps the brand colours', () => {
    expect(tokens.dark['toolbar-bg']).toBe('#06392c');
    expect(tokens.light['toolbar-bg']).toBe('#06392c');
    expect(tokens.dark['secondary']).toBe('#cdb9ff');
    expect(tokens.light['accent']).toBe('#e6ff3a');
    expect(tokens.dark['accent']).toBe('#e6ff3a');
  });

  it('light theme: lighter ink, deep green toolbar and pressed states, lavender cards', () => {
    const light = tokens.light;
    expect(light['bg']).toBe('#faf8f3');
    expect([light['ink'], light['icon'], light['primary']]).toEqual([
      '#0d5a45',
      '#0d5a45',
      '#0d5a45',
    ]);
    expect([light['primary-hover'], light['toolbar-bg']]).toEqual(['#06392c', '#06392c']);
    expect([light['surface'], light['surface-raised']]).toEqual(['#f3effc', '#f3effc']);
    expect(light['border']).toBe('#0d5a4547'); // the ink at 28%
    expect(light['muted']).toBe('#3f6b5d');
    expect([light['secondary'], light['on-secondary']]).toEqual(['#cdb9ff', '#06392c']);
    expect([light['highlight'], light['accent-ink']]).toEqual(['#e6ff3a', '#06392c']);
  });

  it('never uses lime as text, icon or border colour in the light theme', () => {
    const lime = tokens.light['accent'];
    const textOrBorder = [
      'ink',
      'muted',
      'icon',
      'outline',
      'border',
      'focus',
      'accent-ink',
      'primary',
      'primary-hover',
      'on-secondary',
      'on-toolbar',
      'toolbar-icon',
      'toolbar-border',
      'toolbar-focus',
    ];
    for (const role of textOrBorder) {
      expect(tokens.light[role].slice(0, 7), role).not.toBe(lime);
    }
    // And lime on paper really would be unreadable.
    expect(contrastRatio(lime, tokens.light['bg'])).toBeLessThan(1.2);
  });
});

describe('browser chrome colours', () => {
  const indexHtml = readFileSync('src/index.html', 'utf8');
  const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));

  it('match the app toolbar of each theme (the status bar runs into it)', () => {
    for (const theme of THEMES) {
      expect(THEME_BROWSER_COLORS[theme]).toBe(tokens[theme]['toolbar-bg']);
    }
  });

  it('index.html declares one theme-color per colour scheme', () => {
    for (const theme of THEMES) {
      expect(indexHtml).toContain(
        `<meta name="theme-color" content="${THEME_BROWSER_COLORS[theme]}" media="(prefers-color-scheme: ${theme})" />`,
      );
    }
  });

  it("index.html's early script reads the same storage key and colours", () => {
    expect(indexHtml).toContain(`localStorage.getItem('${THEME_STORAGE_KEY}')`);
    expect(indexHtml).toContain(
      `mode === 'dark' ? '${THEME_BROWSER_COLORS.dark}' : '${THEME_BROWSER_COLORS.light}'`,
    );
    expect(isThemeMode('light') && isThemeMode('dark')).toBe(true);
  });

  it('the manifest uses the brand green (splash screen and title bar)', () => {
    expect(manifest.theme_color).toBe(THEME_BROWSER_COLORS.dark);
    expect(manifest.background_color).toBe(THEME_BROWSER_COLORS.dark);
  });
});

/**
 * Components style with tokens only: no raw colour in component styles or templates.
 * (The PDF and Word renderers in core/export colour a document, not the UI.)
 */
describe('no raw colours outside the theme files', () => {
  const APP = 'src/app';
  const RAW_COLOR =
    /#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|oklch|lab|lch)\(|(?<![\w-])(white|black|red|blue|green|gray|grey|purple|orange|yellow)(?![\w-])|mat\.\$[a-z-]+-palette/i;
  const ALLOWED = new Set([
    'core/theme/theme.constants.ts',
    'core/export/pdf-renderer.util.ts',
    'core/export/docx-renderer.util.ts',
  ]);

  it('finds none in src/app styles, templates and code', () => {
    const offenders = readdirSync(APP, { recursive: true, encoding: 'utf8' })
      .map((path) => path.replaceAll('\\', '/'))
      .filter((path) => /\.(scss|html|ts)$/.test(path) && !path.endsWith('.spec.ts'))
      .filter((path) => !ALLOWED.has(path))
      .filter((path) => {
        const text = readFileSync(join(APP, path), 'utf8');
        // In TypeScript only style-like strings count (labels may say "verde").
        const checked = path.endsWith('.ts')
          ? [...text.matchAll(/'(#[0-9a-f]{3,8})'/gi)].map((m) => m[1]).join(' ')
          : text.replace(/\/\/.*$/gm, '');
        return RAW_COLOR.test(checked);
      });
    expect(offenders).toEqual([]);
  });
});

/**
 * Every font (Inter, Newsreader, Material Symbols) is self-hosted, so the app looks the
 * same offline and makes no request to a font CDN.
 */
describe('no external font host', () => {
  const EXTERNAL_FONT =
    /fonts\.(googleapis|gstatic)\.com|use\.typekit\.net|fonts\.bunny\.net|@import\s+url\(\s*['"]?(https?:)?\/\/|url\(\s*['"]?(https?:)?\/\/[^)]*\.(woff2?|ttf|otf|eot)\b|<link[^>]+href=["'](https?:)?\/\/[^"']*font/i;

  const stylesheets = readdirSync('src', { recursive: true, encoding: 'utf8' })
    .map((path) => `src/${path.replaceAll('\\', '/')}`)
    .filter((path) => /\.(s?css)$/.test(path));

  it.each(['src/index.html', 'ngsw-config.json', ...stylesheets])('%s', (path) => {
    expect(readFileSync(path, 'utf8')).not.toMatch(EXTERNAL_FONT);
  });

  it('checks the stylesheets of the theme and of the components', () => {
    expect(stylesheets).toContain('src/theme/_fonts.scss');
    expect(stylesheets.length).toBeGreaterThan(10);
  });

  it('would catch the Google Fonts links the app used to have', () => {
    expect(
      '<link href="https://fonts.googleapis.com/icon?family=Material+Symbols+Outlined" rel="stylesheet" />',
    ).toMatch(EXTERNAL_FONT);
    expect("@import url('https://example.com/font.css');").toMatch(EXTERNAL_FONT);
    expect("src: url(https://cdn.example.com/x.woff2) format('woff2');").toMatch(EXTERNAL_FONT);
  });
});

/** App icons: brand colours only, files rendered at the declared sizes, one version. */
describe('app icons', () => {
  const indexHtml = readFileSync('src/index.html', 'utf8');
  const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')) as {
    icons: { src: string; sizes: string; purpose: string }[];
  };
  const iconUrls = [
    ...manifest.icons.map((icon) => icon.src),
    ...[...indexHtml.matchAll(/<link rel="(?:icon|apple-touch-icon)"[^>]* href="([^"]+)"/g)].map(
      (m) => m[1],
    ),
  ];

  /** Width and height of a PNG, from its IHDR chunk. */
  function pngSize(path: string): [number, number] {
    const data = readFileSync(path);
    expect(data.subarray(1, 4).toString('latin1')).toBe('PNG');
    return [data.readUInt32BE(16), data.readUInt32BE(20)];
  }

  it('every icon URL carries the same cache-busting version', () => {
    expect(iconUrls.length).toBe(manifest.icons.length + 3);
    const versions = new Set(iconUrls.map((url) => /\?v=(\d+)$/.exec(url)?.[1]));
    expect(versions.size).toBe(1);
    expect([...versions][0]).toMatch(/^\d+$/);
  });

  it('every manifest icon is rendered at its declared size', () => {
    for (const icon of manifest.icons) {
      const [width, height] = pngSize(`public/${icon.src.split('?')[0]}`);
      expect(`${width}x${height}`, icon.src).toBe(icon.sizes);
    }
    expect(pngSize('public/icons/apple-touch-icon.png')).toEqual([180, 180]);
    expect(readFileSync('public/favicon.ico').readUInt16LE(4)).toBe(3);
  });

  it('the icon sources use only the brand green and lime (no blue left)', () => {
    for (const file of ['icon.svg', 'icon-maskable.svg']) {
      const svg = readFileSync(`scripts/icons/${file}`, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
      const colors = new Set(
        [...svg.matchAll(/#[0-9a-f]{3,8}\b/gi)].map((m) => m[0].toLowerCase()),
      );
      expect([...colors].sort(), file).toEqual(
        [tokens.light['accent'], tokens.dark['toolbar-bg']].sort(),
      );
    }
    expect(readFileSync('public/favicon.svg', 'utf8')).toBe(
      readFileSync('scripts/icons/icon-maskable.svg', 'utf8'),
    );
  });

  it('the plane is readable on the background (WCAG 3:1 for graphics, 11.5:1 here)', () => {
    expect(contrastRatio(tokens.light['accent'], tokens.dark['toolbar-bg'])).toBeGreaterThan(11);
  });
});
