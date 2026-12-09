import pdfMake from 'pdfmake/build/pdfmake';
import type { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';
import { EXPORT_DOCUMENT_LABELS as L, pageLabel } from '../../shared/labels.constants';
import type {
  ExportDestination,
  ExportDocument,
  ExportItem,
  ExportLeg,
  ExportTrip,
} from './export-document.model';
import { ROUTE_ARROW } from './export-document.util';

/*
 * ExportDocument -> A4 PDF, with pdfmake. Loaded with a dynamic import only when the
 * user exports (see export-renderers.token.ts): pdfmake must never reach the initial
 * bundle.
 *
 * Font: Roboto (Regular and Medium), served from fonts/roboto/ (copied from pdfmake by
 * angular.json). It covers Italian accents, "€", "«»" and "·", but NOT the arrow "→":
 * pdfSafeText replaces it with "›".
 */

/** The TTF files of the PDF font family. */
export interface PdfFontFiles {
  regular: ArrayBuffer | Uint8Array;
  medium: ArrayBuffer | Uint8Array;
}

/** Where the font files are served, relative to the app's base href. */
export const PDF_FONT_URLS = {
  regular: 'fonts/roboto/Roboto-Regular.ttf',
  medium: 'fonts/roboto/Roboto-Medium.ttf',
} as const;

/** Replacements for characters the PDF font has no glyph for. */
const PDF_GLYPH_FALLBACKS: Record<string, string> = {
  [ROUTE_ARROW]: '›',
  // Narrow no-break space (some Intl formats use it): a regular no-break space.
  '\u202f': '\u00a0',
};

const FALLBACK_PATTERN = new RegExp(`[${Object.keys(PDF_GLYPH_FALLBACKS).join('')}]`, 'g');

/** The text with every character missing from the PDF font replaced by a safe one. */
export function pdfSafeText(text: string): string {
  return text.replace(FALLBACK_PATTERN, (char) => PDF_GLYPH_FALLBACKS[char]);
}

const FONT = 'Roboto';
const MUTED = '#555555';
const RULE = '#cccccc';
const HEADER_FILL = '#eeeeee';
const NOTICE_FILL = '#fff4e5';
const LINK = '#1a56c4';

/**
 * A destination block is kept on one page unless its notes are this long: a block
 * taller than a page cannot be kept together.
 */
const UNBREAKABLE_NOTES_MAX_LENGTH = 600;

let fontsPromise: Promise<PdfFontFiles> | undefined;

/**
 * Fetches the font files once per page load (the service worker caches them after
 * the first export, so later exports also work offline).
 */
export function loadPdfFonts(
  baseUri: string,
  fetchFn: typeof fetch = fetch,
): Promise<PdfFontFiles> {
  fontsPromise ??= (async () => {
    const load = async (path: string) => {
      const response = await fetchFn(new URL(path, baseUri).href);
      if (!response.ok) {
        throw new Error(`Font ${path}: HTTP ${response.status}`);
      }
      return response.arrayBuffer();
    };
    const [regular, medium] = await Promise.all([
      load(PDF_FONT_URLS.regular),
      load(PDF_FONT_URLS.medium),
    ]);
    return { regular, medium };
  })();
  // A failed load (e.g. offline before the first export) is retried next time.
  fontsPromise.catch(() => (fontsPromise = undefined));
  return fontsPromise;
}

/** Renders the document as a PDF Blob (application/pdf). */
export async function renderPdf(doc: ExportDocument, fonts: PdfFontFiles): Promise<Blob> {
  pdfMake.addVirtualFileSystem({
    'Roboto-Regular.ttf': base64(fonts.regular),
    'Roboto-Medium.ttf': base64(fonts.medium),
  });
  pdfMake.setFonts({
    [FONT]: {
      normal: 'Roboto-Regular.ttf',
      bold: 'Roboto-Medium.ttf',
      italics: 'Roboto-Regular.ttf',
      bolditalics: 'Roboto-Medium.ttf',
    },
  });
  return pdfMake.createPdf(pdfDocumentDefinition(doc)).getBlob();
}

/** The pdfmake definition of the document (exported for tests). */
export function pdfDocumentDefinition(doc: ExportDocument): TDocumentDefinitions {
  const several = doc.trips.length > 1;
  const content: Content[] = [{ text: t(doc.title), style: 'title' }];
  if (doc.filters) {
    content.push({
      table: { widths: ['*'], body: [[{ text: t(doc.filters), bold: true, margin: [6, 4] }]] },
      layout: { fillColor: NOTICE_FILL, hLineColor: RULE, vLineColor: RULE },
      margin: [0, 0, 0, 12],
    });
  }
  doc.trips.forEach((trip, index) => content.push(...tripContent(trip, several, index > 0)));

  return {
    pageSize: 'A4',
    pageMargins: [40, 48, 40, 56],
    info: { title: t(doc.title), creator: 'Travel Organizer', producer: 'Travel Organizer' },
    defaultStyle: { font: FONT, fontSize: 10, lineHeight: 1.2 },
    styles: {
      title: { fontSize: 20, bold: true, margin: [0, 0, 0, 4] },
      trip: { fontSize: 16, bold: true, margin: [0, 0, 0, 4] },
      group: { fontSize: 13, bold: true, margin: [0, 12, 0, 4] },
      destination: { fontSize: 12, bold: true, margin: [0, 12, 0, 2] },
      route: { fontSize: 12, bold: true, margin: [0, 14, 0, 0] },
      option: { fontSize: 11, bold: true, margin: [0, 8, 0, 2] },
      muted: { color: MUTED },
      tableHeader: { bold: true, fillColor: HEADER_FILL },
      label: { color: MUTED },
      small: { fontSize: 9 },
    },
    footer: (currentPage: number, pageCount: number) => ({
      columns: [
        { text: t(doc.generatedAt), style: 'muted' },
        { text: pageLabel(currentPage, pageCount), alignment: 'right', style: 'muted' },
      ],
      fontSize: 8,
      margin: [40, 20, 40, 0],
    }),
    // Never leave a heading (and its first line) alone at the bottom of a page.
    pageBreakBefore: (node, queries) =>
      !!node.headlineLevel &&
      queries.getFollowingNodesOnPage().length < 2 &&
      queries.getNodesOnNextPage().length > 0,
    content,
  };
}

function tripContent(trip: ExportTrip, withHeading: boolean, newPage: boolean): Content[] {
  const content: Content[] = [];
  if (withHeading) {
    content.push({
      text: t(trip.name),
      style: 'trip',
      pageBreak: newPage ? 'before' : undefined,
      headlineLevel: 1,
    });
  }
  content.push({
    text: [
      { text: `${L.status}: `, style: 'label' },
      `${trip.status} · ${trip.adults} · ${trip.summary}`,
    ],
    margin: [0, 0, 0, 4],
  });
  if (trip.notes) {
    content.push({ text: [{ text: `${L.notes}: `, style: 'label' }, t(trip.notes)] });
  }
  if (!trip.groups.length) {
    content.push({ text: L.noDestinations, style: 'muted', margin: [0, 8, 0, 0] });
  }
  for (const group of trip.groups) {
    if (group.heading) {
      content.push({ text: t(group.heading), style: 'group', headlineLevel: 2 });
    }
    content.push(...group.items.map(itemContent));
  }
  return content;
}

/**
 * A single destination, or a route group as ONE block: its heading, then each option
 * with the same layout as a single destination, titled "Opzione 1 di 3".
 */
function itemContent(item: ExportItem): Content {
  if (item.kind === 'destination') {
    return destinationContent(item.destination);
  }
  return {
    stack: [
      { text: t(item.route.title), style: 'route', headlineLevel: 3 },
      ...item.route.options.map((option) =>
        destinationContent(option.destination, { text: option.label, style: 'option' }),
      ),
    ],
  };
}

/** `title` replaces the destination's own title (the options of a route group). */
function destinationContent(
  destination: ExportDestination,
  title: { text: string; style: string } = { text: destination.title, style: 'destination' },
): Content {
  const details: TableCell[][] = [
    [label(L.journey), destination.journey],
    [label(L.departureDate), t(destination.departureDate)],
  ];
  if (destination.returnDate) {
    details.push([label(L.returnDate), t(destination.returnDate)]);
  }
  details.push(
    [label(L.baggage), destination.baggage],
    [label(L.totalPrice), t(destination.totalPrice)],
    [label(L.pricePerAdult), t(destination.pricePerAdult)],
  );
  if (destination.notes) {
    details.push([label(L.notes), t(destination.notes)]);
  }
  if (destination.link) {
    details.push([
      label(L.link),
      { text: destination.link, link: destination.link, color: LINK, decoration: 'underline' },
    ]);
  }

  return {
    unbreakable: (destination.notes?.length ?? 0) <= UNBREAKABLE_NOTES_MAX_LENGTH,
    stack: [
      { text: t(title.text), style: title.style, headlineLevel: 3 },
      { text: t(destination.route), style: 'muted', margin: [0, 0, 0, 4] },
      {
        table: { widths: [110, '*'], body: details },
        layout: 'noBorders',
        margin: [0, 0, 0, 6],
      },
      legsTable(destination.legs),
      ...destination.legs.filter((leg) => leg.stopovers.length).map(stopoversTable),
    ],
    margin: [0, 0, 0, 8],
  };
}

function legsTable(legs: ExportLeg[]): Content {
  return {
    table: {
      headerRows: 1,
      dontBreakRows: true,
      widths: [52, 90, 60, '*', 60, 90],
      body: [
        [
          { text: L.leg, style: 'tableHeader' },
          { text: L.date, style: 'tableHeader' },
          { text: L.route, style: 'tableHeader' },
          { text: L.times, style: 'tableHeader' },
          { text: L.totalDuration, style: 'tableHeader' },
          { text: L.connection, style: 'tableHeader' },
        ],
        ...legs.map((leg): TableCell[] => [
          { text: leg.title, bold: true },
          t(leg.date),
          t(leg.route),
          t(leg.times),
          leg.duration,
          leg.connection,
        ]),
      ],
    },
    layout: 'lightHorizontalLines',
    style: 'small',
    margin: [0, 0, 0, 6],
  };
}

function stopoversTable(leg: ExportLeg): Content {
  return {
    stack: [
      { text: `${L.stopover} · ${leg.title}`, bold: true, style: 'small', margin: [0, 0, 0, 2] },
      {
        table: {
          headerRows: 1,
          dontBreakRows: true,
          widths: ['*', 60, 60, 60],
          body: [
            [
              { text: L.stopoverAirport, style: 'tableHeader' },
              { text: L.stopoverArrival, style: 'tableHeader' },
              { text: L.stopoverDeparture, style: 'tableHeader' },
              { text: L.layover, style: 'tableHeader' },
            ],
            ...leg.stopovers.map((stop): TableCell[] => [
              t(stop.airport),
              stop.arrivalTime,
              stop.departureTime,
              stop.layover,
            ]),
          ],
        },
        layout: 'lightHorizontalLines',
        style: 'small',
      },
    ],
    margin: [0, 0, 0, 6],
  };
}

function label(text: string): TableCell {
  return { text, style: 'label' };
}

const t = pdfSafeText;

function base64(data: ArrayBuffer | Uint8Array): string {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}
