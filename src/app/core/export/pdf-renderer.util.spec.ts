// @vitest-environment node
import { readFileSync } from 'node:fs';
import * as fontkit from 'fontkit';
import { optionLabel, pageLabel } from '../../shared/labels.constants';
import { ROUTE_ARROW } from './export-document.util';
import {
  loadPdfFonts,
  PDF_FONT_URLS,
  pdfDocumentDefinition,
  pdfSafeText,
  renderPdf,
  type PdfFontFiles,
} from './pdf-renderer.util';
import { allStrings, sampleExportDocument } from './sample-export.fixture';

/*
 * Smoke tests of the PDF renderer, run in Node with the real font files that
 * angular.json copies to fonts/roboto/.
 */

const FONT_DIR = 'node_modules/pdfmake/build/fonts/Roboto';
const fontFile = (name: string) => new Uint8Array(readFileSync(`${FONT_DIR}/${name}`));
const FONTS: PdfFontFiles = {
  regular: fontFile('Roboto-Regular.ttf'),
  medium: fontFile('Roboto-Medium.ttf'),
};

/** The PDF bytes as Latin-1 text, to look for markers (content streams are compressed). */
async function renderToText(): Promise<{ blob: Blob; text: string }> {
  const blob = await renderPdf(sampleExportDocument(), FONTS);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return { blob, text: new TextDecoder('latin1').decode(bytes) };
}

describe('renderPdf', () => {
  it('produces a non-empty PDF ("%PDF" signature, PDF MIME type)', async () => {
    const { blob, text } = await renderToText();
    expect(blob.size).toBeGreaterThan(1000);
    expect(text.startsWith('%PDF-')).toBe(true);
    expect(blob.type).toBe('application/pdf');
  });

  it('embeds the Roboto font, starts each trip on a new page, keeps links clickable', async () => {
    const { text } = await renderToText();
    expect(text).toMatch(/\/FontName \/[A-Z]{6}\+Roboto/);
    // 3 trips, each starting on a new page.
    expect(text.match(/\/Type \/Page\b(?!s)/g)!.length).toBeGreaterThanOrEqual(3);
    expect(text).toContain('/URI (https://example.com/voli?da=BRI&a=PRG)');
  });

  it('uses A4 pages and numbers them in the footer', () => {
    const definition = pdfDocumentDefinition(sampleExportDocument());
    expect(definition.pageSize).toBe('A4');
    const footer = (definition.footer as (page: number, pages: number) => unknown)(2, 5);
    expect(allStrings(footer)).toEqual(
      expect.arrayContaining(['Generato il 9 dicembre 2026 alle 12:39', pageLabel(2, 5)]),
    );
  });

  it('only uses characters the embedded fonts can draw', () => {
    const definition = pdfDocumentDefinition(sampleExportDocument());
    const footer = (definition.footer as (page: number, pages: number) => unknown)(12, 34);
    const texts = allStrings([definition.content, footer]).join('');
    expect(texts).toContain('€');
    expect(texts).toContain('à');

    for (const file of [FONTS.regular, FONTS.medium]) {
      const font = fontkit.create(Buffer.from(file as Uint8Array)) as fontkit.Font;
      const missing = [...new Set(texts)].filter(
        (char) => !/\s/.test(char) && !font.hasGlyphForCodePoint(char.codePointAt(0)!),
      );
      expect(missing).toEqual([]);
    }
  });
});

describe('route groups in the PDF', () => {
  /** The content of the first trip's route group block (May 2026: two options). */
  function routeBlock() {
    const definition = pdfDocumentDefinition(sampleExportDocument());
    const blocks = definition.content as { stack?: unknown[] }[];
    const route = blocks.find(
      (block) =>
        Array.isArray(block.stack) &&
        (block.stack[0] as { style?: string } | undefined)?.style === 'route',
    );
    if (!route?.stack) {
      throw new Error('No route group block');
    }
    return route.stack as { text?: string; style?: string; stack?: unknown[] }[];
  }

  it('renders a route group as ONE block: heading, then its options in order', () => {
    const [heading, ...options] = routeBlock();
    expect(heading.text).toBe('Bari › Praga · Andata e ritorno · maggio 2026');
    expect(options).toHaveLength(2);
    // Each option keeps the layout of a single destination, titled "Opzione n di N".
    const titles = options.map((option) => (option.stack![0] as { text: string }).text);
    expect(titles).toEqual([optionLabel(0, 2), optionLabel(1, 2)]);
    const singleLayout = (option: { stack?: unknown[] }) =>
      option.stack!.slice(1, 3).map((part) => Object.keys(part as object).sort());
    expect(singleLayout(options[0])).toEqual(singleLayout(options[1]));
    expect(allStrings(options[0])).toEqual(expect.arrayContaining(['1.234,56 €']));
  });
});

describe('pdfSafeText', () => {
  it('replaces the arrow, which Roboto lacks, and keeps everything else', () => {
    expect(pdfSafeText(`BRI ${ROUTE_ARROW} PRG · 300,00 € «città»`)).toBe(
      'BRI › PRG · 300,00 € «città»',
    );
  });
});

describe('loadPdfFonts', () => {
  it('fetches the fonts relative to the base href, once', async () => {
    const fetchFn = vi.fn<(url: string) => Promise<Response>>(
      async () => new Response(new Uint8Array([1, 2, 3])),
    );
    const base = 'https://example.com/travel-organizer/trips/abc';
    const first = await loadPdfFonts(base, fetchFn as typeof fetch);
    const second = await loadPdfFonts(base, fetchFn as typeof fetch);

    expect(second).toBe(first);
    expect(fetchFn.mock.calls.map(([url]) => url)).toEqual([
      `https://example.com/travel-organizer/trips/${PDF_FONT_URLS.regular}`,
      `https://example.com/travel-organizer/trips/${PDF_FONT_URLS.medium}`,
    ]);
  });
});
