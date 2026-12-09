import { DOCUMENT, inject, Injectable } from '@angular/core';
import { deliverFile, type DeliveryOutcome } from './file-delivery.util';

/**
 * Injectable entry point of `deliverFile` (file-delivery.util.ts): the share sheet on
 * phones and tablets, a download on desktops. Files are never uploaded nor stored.
 * UI tests replace it with `fakeExport()`.
 */
@Injectable({ providedIn: 'root' })
export class FileDeliveryService {
  private readonly document = inject(DOCUMENT);

  /** See `deliverFile`: 'cancelled' (share sheet dismissed) is not an error. */
  deliver(blob: Blob, fileName: string): Promise<DeliveryOutcome> {
    return deliverFile(blob, fileName, {
      document: this.document,
      view: this.document.defaultView,
    });
  }
}
