import { DOCUMENT, inject, Injectable } from '@angular/core';

/** How a file reached the user: share sheet, download, or share sheet dismissed. */
export type DeliveryOutcome = 'shared' | 'downloaded' | 'cancelled';

/** How long a download's Blob URL stays valid: enough for every browser to start it. */
export const BLOB_URL_LIFETIME_MS = 10_000;

/**
 * Hands a generated file to the user. Where the device can share files
 * (navigator.canShare({ files })), it opens the share sheet (save to Files, send by
 * mail…); elsewhere, or when sharing is refused, it downloads the file through a
 * temporary Blob URL, revoked afterwards. Files are never uploaded nor stored.
 */
@Injectable({ providedIn: 'root' })
export class FileDeliveryService {
  private readonly document = inject(DOCUMENT);

  /**
   * Resolves to 'cancelled' when the user dismisses the share sheet: that is not an
   * error. Rejects only when sharing fails for another reason than the ones below.
   */
  async deliver(blob: Blob, fileName: string): Promise<DeliveryOutcome> {
    const navigator = this.document.defaultView?.navigator;
    const file = new File([blob], fileName, { type: blob.type });
    if (navigator?.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: fileName });
        return 'shared';
      } catch (e) {
        if (errorName(e) === 'AbortError') {
          return 'cancelled';
        }
        // NotAllowedError: the user activation expired while the file was generated
        // (or sharing is blocked): fall back to a download.
        if (errorName(e) !== 'NotAllowedError') {
          throw e;
        }
      }
    }
    this.download(blob, fileName);
    return 'downloaded';
  }

  private download(blob: Blob, fileName: string): void {
    const url = URL.createObjectURL(blob);
    const link = this.document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.rel = 'noopener';
    link.style.display = 'none';
    this.document.body.append(link);
    try {
      link.click();
    } finally {
      link.remove();
      // Revoked later, not at once: some browsers start the download asynchronously.
      setTimeout(() => URL.revokeObjectURL(url), BLOB_URL_LIFETIME_MS);
    }
  }
}

function errorName(e: unknown): string | undefined {
  return e instanceof Error || e instanceof DOMException ? e.name : undefined;
}
