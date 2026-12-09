import { TestBed } from '@angular/core/testing';
import { BLOB_URL_LIFETIME_MS, FileDeliveryService } from './file-delivery.service';

describe('FileDeliveryService', () => {
  const blob = new Blob(['%PDF-1.7'], { type: 'application/pdf' });
  let clicked: HTMLAnchorElement[];
  let createObjectURL: ReturnType<typeof vi.fn>;
  let revokeObjectURL: ReturnType<typeof vi.fn>;

  function stubNavigator(
    canShare: boolean | undefined,
    share?: (data: ShareData) => Promise<void>,
  ) {
    Object.defineProperty(navigator, 'canShare', {
      configurable: true,
      value: canShare === undefined ? undefined : vi.fn(() => canShare),
    });
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
  }

  beforeEach(() => {
    clicked = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicked.push(this);
    });
    createObjectURL = vi.fn(() => 'blob:test-url');
    revokeObjectURL = vi.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    stubNavigator(undefined);
  });

  const service = () => TestBed.inject(FileDeliveryService);

  it('opens the share sheet with the file where files can be shared', async () => {
    const share = vi.fn<(data: ShareData) => Promise<void>>(async () => undefined);
    stubNavigator(true, share);

    await expect(service().deliver(blob, 'viaggio.pdf')).resolves.toBe('shared');

    const file = share.mock.calls[0][0].files![0];
    expect(file.name).toBe('viaggio.pdf');
    expect(file.type).toBe('application/pdf');
    expect(clicked).toEqual([]);
  });

  it('treats a dismissed share sheet as a cancellation, not an error, and downloads nothing', async () => {
    stubNavigator(true, async () => {
      throw new DOMException('Share canceled', 'AbortError');
    });

    await expect(service().deliver(blob, 'viaggio.pdf')).resolves.toBe('cancelled');
    expect(clicked).toEqual([]);
  });

  it('falls back to a download when sharing is not allowed (expired user activation)', async () => {
    stubNavigator(true, async () => {
      throw new DOMException('Must be handling a user gesture', 'NotAllowedError');
    });

    await expect(service().deliver(blob, 'viaggio.pdf')).resolves.toBe('downloaded');
    expect(clicked).toHaveLength(1);
  });

  it('rejects on any other share failure', async () => {
    stubNavigator(true, async () => {
      throw new DOMException('Bad data', 'DataError');
    });
    await expect(service().deliver(blob, 'viaggio.pdf')).rejects.toThrow('Bad data');
  });

  it('downloads through a Blob URL, revoked afterwards, where files cannot be shared', async () => {
    vi.useFakeTimers();
    stubNavigator(false, vi.fn());

    await expect(service().deliver(blob, 'travel-organizer_x_2026-12-09.docx')).resolves.toBe(
      'downloaded',
    );

    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(clicked).toHaveLength(1);
    expect(clicked[0].download).toBe('travel-organizer_x_2026-12-09.docx');
    expect(clicked[0].getAttribute('href')).toBe('blob:test-url');
    expect(clicked[0].isConnected).toBe(false);
    expect(revokeObjectURL).not.toHaveBeenCalled();

    vi.advanceTimersByTime(BLOB_URL_LIFETIME_MS);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:test-url');
  });

  it('downloads when the browser has no Web Share API', async () => {
    stubNavigator(undefined);
    await expect(service().deliver(blob, 'viaggio.json')).resolves.toBe('downloaded');
    expect(clicked).toHaveLength(1);
  });
});
