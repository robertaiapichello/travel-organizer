// @vitest-environment node
import { inflateRawSync } from 'node:zlib';
import { EXPORT_DOCUMENT_LABELS, optionLabel } from '../../shared/labels.constants';
import { EXPORT_MIME_TYPES } from './export-file-name.util';
import { renderDocx } from './docx-renderer.util';
import { sampleExportDocument } from './sample-export.fixture';

/*
 * Smoke tests of the Word renderer, run in Node: the .docx is a real zip archive and
 * its document.xml has real headings, tables, page breaks and A4 pages.
 */

async function render(doc = sampleExportDocument()) {
  const blob = await renderDocx(doc);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return { blob, bytes, xml: readZipEntry(bytes, 'word/document.xml') ?? '' };
}

describe('renderDocx', () => {
  it('produces a non-empty .docx (zip "PK" signature, Word MIME type)', async () => {
    const { blob, bytes } = await render();
    expect(blob.size).toBeGreaterThan(1000);
    expect([...bytes.subarray(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]);
    expect(blob.type).toBe(EXPORT_MIME_TYPES.docx);
  });

  it('uses real headings and tables, on A4 pages', async () => {
    const { xml } = await render();
    expect(xml).toContain('w:val="Title"');
    expect(xml).toContain('w:val="Heading1"');
    expect(xml).toContain('w:val="Heading2"');
    expect(xml).toContain('w:val="Heading3"');
    expect(xml.match(/<w:tbl>/g)?.length).toBeGreaterThan(5);
    expect(xml).toMatch(/<w:pgSz w:w="11906" w:h="16838"/);
    expect(xml).not.toContain('<w:drawing');
  });

  it('starts every trip after the first on a new page', async () => {
    const { xml } = await render();
    // 3 trips: the 2nd and 3rd headings break the page.
    expect(xml.match(/<w:pageBreakBefore\/>/g)).toHaveLength(2);
  });

  it('contains the texts of the document: filters, accents, arrows, prices, links', async () => {
    const { xml } = await render();
    expect(xml).toContain('Filtri applicati: ricerca «città»');
    expect(xml).toContain('Città d’Europa: Praga &amp; Zurigo');
    expect(xml).toContain('Bari → Praga');
    expect(xml).toContain('22:00 → 16:00 +1');
    expect(xml).toMatch(/1\.234,56\s€/);
    expect(xml).toContain(EXPORT_DOCUMENT_LABELS.unknownStopovers);
    expect(xml).toContain(EXPORT_DOCUMENT_LABELS.noDestinations);
    expect(xml).toContain('<w:hyperlink');
    // Multi-line notes become explicit line breaks.
    expect(xml).toContain('<w:br/>');
  });

  it('renders a route group as a Heading 3 and its options as Heading 4, with real tables', async () => {
    const { xml } = await render();
    const route = xml.indexOf('Bari → Praga · Andata e ritorno · maggio 2026');
    const first = xml.indexOf(optionLabel(0, 2));
    const second = xml.indexOf(optionLabel(1, 2));
    expect(route).toBeGreaterThan(0);
    expect(first).toBeGreaterThan(route);
    expect(second).toBeGreaterThan(first);
    expect(xml).toContain('w:val="Heading4"');
    // Both options have the tables of a single destination (details and legs).
    expect(xml.slice(first, second).match(/<w:tbl>/g)?.length).toBeGreaterThanOrEqual(2);
    // The heading sits right before the first option (Heading 3 style).
    const headingStyle = xml.lastIndexOf('<w:pStyle', route);
    expect(xml.slice(headingStyle, route)).toContain('w:val="Heading3"');
  });

  it('numbers the pages in the footer', async () => {
    const { bytes } = await render();
    const footer = readZipEntry(bytes, 'word/footer1.xml') ?? '';
    expect(footer).toContain('PAGE');
    expect(footer).toContain('NUMPAGES');
    expect(footer).toContain('Generato il 9 dicembre 2026 alle 12:39');
  });
});

/**
 * Reads one file of a zip archive (e.g. word/document.xml of a .docx) as UTF-8, with
 * Node's zlib only. For tests running in the Node environment.
 */
function readZipEntry(zip: Uint8Array, name: string): string | undefined {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  let end = zip.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) {
    end--;
  }
  if (end < 0) {
    throw new Error('Not a zip archive');
  }
  const count = view.getUint16(end + 10, true);
  let offset = view.getUint32(end + 16, true);
  for (let i = 0; i < count; i++) {
    const method = view.getUint16(offset + 10, true);
    const size = view.getUint32(offset + 20, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const local = view.getUint32(offset + 42, true);
    const entryName = new TextDecoder().decode(zip.subarray(offset + 46, offset + 46 + nameLength));
    if (entryName === name) {
      const start =
        local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const data = zip.subarray(start, start + size);
      return new TextDecoder().decode(method === 8 ? inflateRawSync(data) : data);
    }
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return undefined;
}
