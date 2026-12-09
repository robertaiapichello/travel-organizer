import type { Provider } from '@angular/core';
import type { ExportDocument } from '../../../core/export/export-document.model';
import {
  EXPORT_RENDERERS,
  type ExportRenderers,
} from '../../../core/export/export-renderers.token';
import { FileDeliveryService } from '../../../core/export/file-delivery.service';
import type { DeliveryOutcome } from '../../../core/export/file-delivery.util';

/** A delivered file, as the fake delivery recorded it. */
export interface DeliveredFile {
  blob: Blob;
  name: string;
}

/**
 * Fake renderers (tiny Blobs with the right signature, recording the documents) and a
 * fake delivery (recording the files) for tests of the export UI.
 */
export function fakeExport() {
  const documents: ExportDocument[] = [];
  const delivered: DeliveredFile[] = [];
  let outcome: DeliveryOutcome | Error = 'downloaded';
  let renderError: Error | null = null;

  const render = (signature: string, type: string) => async (doc: ExportDocument) => {
    if (renderError) {
      throw renderError;
    }
    documents.push(doc);
    return new Blob([signature], { type });
  };
  const renderers: ExportRenderers = {
    pdf: render('%PDF-1.7', 'application/pdf'),
    docx: render('PK', 'application/vnd.openxmlformats'),
  };
  const delivery = {
    deliver: async (blob: Blob, name: string): Promise<DeliveryOutcome> => {
      if (outcome instanceof Error) {
        throw outcome;
      }
      delivered.push({ blob, name });
      return outcome;
    },
  };

  return {
    providers: [
      { provide: EXPORT_RENDERERS, useValue: renderers },
      { provide: FileDeliveryService, useValue: delivery },
    ] as Provider[],
    renderers,
    delivery,
    /** Documents passed to the renderers, in order. */
    documents,
    /** Files handed to the user, in order. */
    delivered,
    /** What the next deliveries do: an outcome, or an error to throw. */
    deliverWith(next: DeliveryOutcome | Error) {
      outcome = next;
    },
    /** Makes the renderers fail (null: succeed again). */
    failRendering(error: Error | null) {
      renderError = error;
    },
  };
}

/** The JSON text of a delivered file. */
export function deliveredText(file: DeliveredFile): Promise<string> {
  return file.blob.text();
}
