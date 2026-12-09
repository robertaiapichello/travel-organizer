import { DOCUMENT, inject, InjectionToken } from '@angular/core';
import type { ExportDocument } from './export-document.model';

/** Turns an ExportDocument into a file. */
export interface ExportRenderers {
  pdf(doc: ExportDocument): Promise<Blob>;
  docx(doc: ExportDocument): Promise<Blob>;
}

/**
 * The PDF and Word renderers. pdfmake and docx are large: they are loaded with dynamic
 * imports only when the user exports, so they never reach the initial bundle nor the
 * trips pages' chunks. Tests replace this token with fakes.
 */
export const EXPORT_RENDERERS = new InjectionToken<ExportRenderers>('ExportRenderers', {
  providedIn: 'root',
  factory: () => {
    const baseUri = inject(DOCUMENT).baseURI;
    return {
      async pdf(doc) {
        const { loadPdfFonts, renderPdf } = await import('./pdf-renderer.util');
        return renderPdf(doc, await loadPdfFonts(baseUri));
      },
      async docx(doc) {
        const { renderDocx } = await import('./docx-renderer.util');
        return renderDocx(doc);
      },
    };
  },
});
