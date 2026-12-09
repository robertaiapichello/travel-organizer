import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Footer,
  HeadingLevel,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { EXPORT_DOCUMENT_LABELS as L } from '../../shared/labels.constants';
import type {
  ExportDestination,
  ExportDocument,
  ExportItem,
  ExportLeg,
  ExportTrip,
} from './export-document.model';
import { EXPORT_MIME_TYPES } from './export-file-name.util';

/*
 * ExportDocument -> editable Word document (.docx), with the docx library. Loaded with
 * a dynamic import only when the user exports (see export-renderers.token.ts).
 *
 * Built to be edited: real headings (Title, Heading 1-4, so Word's navigation pane and
 * table of contents work), real tables, no images, A4 with 2 cm margins. A route group
 * is a Heading 3 followed by its options, each a Heading 4 with the tables of a single
 * destination.
 */

/** A4 in twentieths of a point, and 2 cm margins. */
const A4 = { width: 11906, height: 16838 };
const MARGIN = 1134;

const FONT = 'Calibri';
const MUTED = '555555';
const HEADER_FILL = 'EEEEEE';
const NOTICE_FILL = 'FFF4E5';
const RULE = 'BBBBBB';

/** Renders the document as a .docx Blob. */
export async function renderDocx(doc: ExportDocument): Promise<Blob> {
  const blob = await Packer.toBlob(docxDocument(doc));
  return blob.type ? blob : new Blob([blob], { type: EXPORT_MIME_TYPES.docx });
}

/** The docx Document (exported for tests). */
export function docxDocument(doc: ExportDocument): Document {
  const several = doc.trips.length > 1;
  const children: (Paragraph | Table)[] = [
    new Paragraph({ text: doc.title, heading: HeadingLevel.TITLE }),
  ];
  if (doc.filters) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: doc.filters, bold: true })],
        shading: { type: ShadingType.CLEAR, color: 'auto', fill: NOTICE_FILL },
        border: {
          top: { style: BorderStyle.SINGLE, size: 4, color: RULE, space: 4 },
          bottom: { style: BorderStyle.SINGLE, size: 4, color: RULE, space: 4 },
          left: { style: BorderStyle.SINGLE, size: 4, color: RULE, space: 4 },
          right: { style: BorderStyle.SINGLE, size: 4, color: RULE, space: 4 },
        },
        spacing: { after: 240 },
      }),
    );
  }
  doc.trips.forEach((trip, index) => children.push(...tripContent(trip, several, index > 0)));

  return new Document({
    creator: 'Travel Organizer',
    title: doc.title,
    styles: {
      default: {
        document: { run: { font: FONT, size: 22 } },
        title: { run: { font: FONT, size: 44, bold: true } },
        heading1: {
          run: { font: FONT, size: 32, bold: true },
          paragraph: { spacing: { before: 240, after: 120 }, keepNext: true },
        },
        heading2: {
          run: { font: FONT, size: 26, bold: true },
          paragraph: { spacing: { before: 240, after: 120 }, keepNext: true },
        },
        heading3: {
          run: { font: FONT, size: 24, bold: true },
          paragraph: { spacing: { before: 240, after: 60 }, keepNext: true },
        },
        heading4: {
          run: { font: FONT, size: 22, bold: true },
          paragraph: { spacing: { before: 160, after: 60 }, keepNext: true },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: A4,
            margin: { top: MARGIN, right: MARGIN, bottom: MARGIN, left: MARGIN },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({ text: `${doc.generatedAt} · `, size: 16, color: MUTED }),
                  new TextRun({
                    children: [
                      `${L.page} `,
                      PageNumber.CURRENT,
                      ` ${L.pageOf} `,
                      PageNumber.TOTAL_PAGES,
                    ],
                    size: 16,
                    color: MUTED,
                  }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });
}

function tripContent(
  trip: ExportTrip,
  withHeading: boolean,
  newPage: boolean,
): (Paragraph | Table)[] {
  const content: (Paragraph | Table)[] = [];
  if (withHeading) {
    content.push(
      new Paragraph({ text: trip.name, heading: HeadingLevel.HEADING_1, pageBreakBefore: newPage }),
    );
  }
  content.push(labelled(L.status, `${trip.status} · ${trip.adults} · ${trip.summary}`));
  if (trip.notes) {
    content.push(labelled(L.notes, trip.notes));
  }
  if (!trip.groups.length) {
    content.push(
      new Paragraph({ children: [new TextRun({ text: L.noDestinations, color: MUTED })] }),
    );
  }
  for (const group of trip.groups) {
    if (group.heading) {
      content.push(new Paragraph({ text: group.heading, heading: HeadingLevel.HEADING_2 }));
    }
    for (const item of group.items) {
      content.push(...itemContent(item));
    }
  }
  return content;
}

/** A single destination, or a route group: its heading, then each option. */
function itemContent(item: ExportItem): (Paragraph | Table)[] {
  if (item.kind === 'destination') {
    return destinationContent(item.destination);
  }
  return [
    new Paragraph({ text: item.route.title, heading: HeadingLevel.HEADING_3 }),
    ...item.route.options.flatMap((option) =>
      destinationContent(option.destination, option.label, HeadingLevel.HEADING_4),
    ),
  ];
}

/** `title` and `heading` replace the destination's own (the options of a route group). */
function destinationContent(
  destination: ExportDestination,
  title: string = destination.title,
  heading: (typeof HeadingLevel)[keyof typeof HeadingLevel] = HeadingLevel.HEADING_3,
): (Paragraph | Table)[] {
  const details: [string, string | Paragraph][] = [
    [L.journey, destination.journey],
    [L.departureDate, destination.departureDate],
  ];
  if (destination.returnDate) {
    details.push([L.returnDate, destination.returnDate]);
  }
  details.push(
    [L.baggage, destination.baggage],
    [L.totalPrice, destination.totalPrice],
    [L.pricePerAdult, destination.pricePerAdult],
  );
  if (destination.notes) {
    details.push([L.notes, destination.notes]);
  }
  if (destination.link) {
    details.push([L.link, linkParagraph(destination.link)]);
  }

  const content: (Paragraph | Table)[] = [
    new Paragraph({ text: title, heading }),
    new Paragraph({
      children: [new TextRun({ text: destination.route, color: MUTED })],
      spacing: { after: 120 },
      keepNext: true,
    }),
    table(
      [25, 75],
      details.map(([name, value]) => [cell(name, { bold: true }), cell(value)]),
    ),
    spacer(),
    table(
      [12, 20, 14, 22, 12, 20],
      [
        [L.leg, L.date, L.route, L.times, L.totalDuration, L.connection].map((h) => headerCell(h)),
        ...destination.legs.map((leg) => [
          cell(leg.title, { bold: true }),
          cell(leg.date),
          cell(leg.route),
          cell(leg.times),
          cell(leg.duration),
          cell(leg.connection),
        ]),
      ],
      true,
    ),
  ];
  for (const leg of destination.legs.filter((l) => l.stopovers.length)) {
    content.push(...stopoversContent(leg));
  }
  content.push(spacer());
  return content;
}

function stopoversContent(leg: ExportLeg): (Paragraph | Table)[] {
  return [
    new Paragraph({
      children: [new TextRun({ text: `${L.stopover} · ${leg.title}`, bold: true })],
      spacing: { before: 120, after: 60 },
      keepNext: true,
    }),
    table(
      [52, 16, 16, 16],
      [
        [L.stopoverAirport, L.stopoverArrival, L.stopoverDeparture, L.layover].map((h) =>
          headerCell(h),
        ),
        ...leg.stopovers.map((stop) => [
          cell(stop.airport),
          cell(stop.arrivalTime),
          cell(stop.departureTime),
          cell(stop.layover),
        ]),
      ],
      true,
    ),
  ];
}

/** A full-width table; `widths` in percent. */
function table(widths: number[], rows: TableCell[][], withHeader = false): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    columnWidths: widths.map((w) => Math.round(((A4.width - 2 * MARGIN) * w) / 100)),
    rows: rows.map(
      (cells, index) =>
        new TableRow({ children: cells, tableHeader: withHeader && index === 0, cantSplit: true }),
    ),
  });
}

function cell(value: string | Paragraph, options: { bold?: boolean } = {}): TableCell {
  return new TableCell({
    children: [
      typeof value === 'string'
        ? new Paragraph({ children: textRuns(value, options.bold) })
        : value,
    ],
    margins: { top: 40, bottom: 40, left: 80, right: 80 },
  });
}

function headerCell(text: string): TableCell {
  return new TableCell({
    children: [new Paragraph({ children: [new TextRun({ text, bold: true })] })],
    shading: { type: ShadingType.CLEAR, color: 'auto', fill: HEADER_FILL },
    margins: { top: 40, bottom: 40, left: 80, right: 80 },
  });
}

function labelled(label: string, value: string): Paragraph {
  return new Paragraph({
    children: [new TextRun({ text: `${label}: `, color: MUTED }), ...textRuns(value)],
    spacing: { after: 60 },
  });
}

function linkParagraph(link: string): Paragraph {
  return new Paragraph({
    children: [
      new ExternalHyperlink({
        link,
        children: [new TextRun({ text: link, color: '1A56C4', underline: {} })],
      }),
    ],
  });
}

/** One run per line: Word ignores line feeds inside a run, line breaks are explicit. */
function textRuns(text: string, bold?: boolean): TextRun[] {
  return text
    .split(/\r?\n/)
    .map((line, index) => new TextRun({ text: line, bold, break: index ? 1 : undefined }));
}

function spacer(): Paragraph {
  return new Paragraph({ text: '', spacing: { after: 60 } });
}
