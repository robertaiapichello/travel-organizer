/**
 * The single place where a generated file reaches the user: the share sheet on
 * touch-first devices, a download everywhere else. Nothing else in the app may call
 * navigator.share or create download links (a test in file-delivery.util.spec.ts
 * enforces it).
 */

/** How a file reached the user: share sheet, download, or share sheet dismissed. */
export type DeliveryOutcome = 'shared' | 'downloaded' | 'cancelled';

/** How long a download's Blob URL stays valid: enough for every browser to start it. */
export const BLOB_URL_LIFETIME_MS = 10_000;

/** The part of `navigator` the delivery reads (userAgentData is Chromium-only). */
export interface DeliveryNavigator {
  readonly userAgentData?: { readonly mobile?: boolean };
  canShare?(data?: ShareData): boolean;
  share?(data?: ShareData): Promise<void>;
}

/** The part of `window` the delivery reads; a fake one in unit tests. */
export interface DeliveryView {
  readonly navigator?: DeliveryNavigator;
  matchMedia?(query: string): { readonly matches: boolean };
}

/**
 * True on phones and tablets, false on desktops and laptops (touchscreen laptops
 * included, whose primary pointer is the mouse or touchpad):
 * - `navigator.userAgentData.mobile === true` (Chromium on phones) is decisive;
 * - otherwise the primary pointer decides: `(pointer: coarse)` is a finger (iPhone,
 *   iPad, Android tablets, whose userAgentData reports mobile: false);
 * - without matchMedia the device counts as a desktop, so the file is downloaded.
 */
export function isTouchFirstDevice(view: DeliveryView | null | undefined): boolean {
  if (view?.navigator?.userAgentData?.mobile === true) {
    return true;
  }
  try {
    return view?.matchMedia?.('(pointer: coarse)').matches === true;
  } catch {
    return false;
  }
}

/**
 * True when the file should go to the share sheet: a touch-first device whose
 * browser can share files. Desktops never share, even where canShare says they could
 * (Chrome on Windows does).
 */
export function shouldShareFile(view: DeliveryView | null | undefined, file: File): boolean {
  if (!isTouchFirstDevice(view)) {
    return false;
  }
  const navigator = view?.navigator;
  try {
    return (
      typeof navigator?.share === 'function' && navigator.canShare?.({ files: [file] }) === true
    );
  } catch {
    return false;
  }
}

/** Where deliverFile works: the document for the download link, the window it reads. */
export interface DeliveryEnvironment {
  readonly document: Document;
  readonly view: DeliveryView | null | undefined;
}

/**
 * Hands a generated file to the user. On a touch-first device that can share files,
 * opens the share sheet (save to Files, send by mail…); there a dismissed sheet
 * resolves to 'cancelled' (not an error, nothing is downloaded) and any other share
 * failure falls back to a download. Everywhere else the file is downloaded through a
 * temporary Blob URL, revoked afterwards. Rejects only when the download itself fails.
 */
export async function deliverFile(
  blob: Blob,
  fileName: string,
  env: DeliveryEnvironment,
): Promise<DeliveryOutcome> {
  const file = new File([blob], fileName, { type: blob.type });
  if (shouldShareFile(env.view, file)) {
    try {
      await env.view!.navigator!.share!({ files: [file], title: fileName });
      return 'shared';
    } catch (e) {
      if (errorName(e) === 'AbortError') {
        return 'cancelled';
      }
      // NotAllowedError (the user activation expired while the file was generated),
      // DataError and the like: the user still gets the file, as a download.
      console.warn('Sharing failed, downloading instead', e);
    }
  }
  downloadFile(blob, fileName, env.document);
  return 'downloaded';
}

function downloadFile(blob: Blob, fileName: string, document: Document): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    // Revoked later, not at once: some browsers start the download asynchronously.
    setTimeout(() => URL.revokeObjectURL(url), BLOB_URL_LIFETIME_MS);
  }
}

function errorName(e: unknown): string | undefined {
  return e instanceof Error || e instanceof DOMException ? e.name : undefined;
}
