/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  BLOB_URL_LIFETIME_MS,
  deliverFile,
  type DeliveryView,
  isTouchFirstDevice,
  shouldShareFile,
} from './file-delivery.util';

type Share = (data?: ShareData) => Promise<void>;

interface FakeDevice {
  /** navigator.userAgentData.mobile; undefined: no userAgentData (Safari, Firefox). */
  mobile?: boolean;
  /** Primary pointer, as `(pointer: coarse)` reports it; undefined: no matchMedia. */
  pointer?: 'coarse' | 'fine';
  canShare?: boolean;
  share?: Share;
}

function view(device: FakeDevice): DeliveryView {
  return {
    navigator: {
      userAgentData: device.mobile === undefined ? undefined : { mobile: device.mobile },
      canShare: device.canShare === undefined ? undefined : () => device.canShare!,
      share: device.share,
    },
    matchMedia:
      device.pointer === undefined
        ? undefined
        : (query) => ({ matches: query === '(pointer: coarse)' && device.pointer === 'coarse' }),
  };
}

/** Chrome on Windows: canShare({ files }) is true, yet the file must be downloaded. */
const DESKTOP_CHROME: FakeDevice = { mobile: false, pointer: 'fine', canShare: true };
const ANDROID_PHONE: FakeDevice = { mobile: true, pointer: 'coarse', canShare: true };
const IPHONE: FakeDevice = { pointer: 'coarse', canShare: true };
/** Chrome on Android tablets reports mobile: false; the pointer gives it away. */
const ANDROID_TABLET: FakeDevice = { mobile: false, pointer: 'coarse', canShare: true };
const IPAD: FakeDevice = { pointer: 'coarse', canShare: true };
const DESKTOP_SAFARI: FakeDevice = { pointer: 'fine', canShare: true };

const blob = new Blob(['%PDF-1.7'], { type: 'application/pdf' });
const pdf = () => new File([blob], 'viaggio.pdf', { type: 'application/pdf' });

describe('isTouchFirstDevice', () => {
  it.each([
    ['Chrome on a Windows desktop', DESKTOP_CHROME, false],
    ['Safari on a Mac', DESKTOP_SAFARI, false],
    ['a touchscreen laptop (fine primary pointer)', { mobile: false, pointer: 'fine' }, false],
    ['an Android phone', ANDROID_PHONE, true],
    ['an iPhone (no userAgentData)', IPHONE, true],
    ['an Android tablet (mobile: false)', ANDROID_TABLET, true],
    ['an iPad', IPAD, true],
    ['a phone whose browser has no matchMedia', { mobile: true }, true],
  ] as const)('%s → %s', (_name, device, expected) => {
    expect(isTouchFirstDevice(view(device))).toBe(expected);
  });

  it('counts as a desktop when nothing can be detected', () => {
    expect(isTouchFirstDevice(null)).toBe(false);
    expect(isTouchFirstDevice({})).toBe(false);
    expect(isTouchFirstDevice(view({}))).toBe(false);
    expect(
      isTouchFirstDevice({
        matchMedia: () => {
          throw new Error('unsupported');
        },
      }),
    ).toBe(false);
  });
});

describe('shouldShareFile', () => {
  const share: Share = async () => undefined;

  it('never shares on a desktop, even where canShare({ files }) is true', () => {
    expect(shouldShareFile(view({ ...DESKTOP_CHROME, share }), pdf())).toBe(false);
    expect(shouldShareFile(view({ ...DESKTOP_SAFARI, share }), pdf())).toBe(false);
  });

  it('shares on phones and tablets that can share files', () => {
    for (const device of [ANDROID_PHONE, IPHONE, ANDROID_TABLET, IPAD]) {
      expect(shouldShareFile(view({ ...device, share }), pdf())).toBe(true);
    }
  });

  it('does not share on a phone whose browser cannot share files', () => {
    expect(shouldShareFile(view({ ...IPHONE, canShare: false, share }), pdf())).toBe(false);
    expect(shouldShareFile(view({ ...IPHONE, canShare: undefined, share }), pdf())).toBe(false);
    expect(shouldShareFile(view({ ...IPHONE, share: undefined }), pdf())).toBe(false);
  });
});

describe('deliverFile', () => {
  let clicked: HTMLAnchorElement[];
  let createObjectURL: ReturnType<typeof vi.fn>;
  let revokeObjectURL: ReturnType<typeof vi.fn>;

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
  });

  const deliver = (device: FakeDevice, fileName = 'viaggio.pdf') =>
    deliverFile(blob, fileName, { document, view: view(device) });

  it('downloads on a desktop through a Blob URL, revoked afterwards, without sharing', async () => {
    vi.useFakeTimers();
    const share = vi.fn<Share>(async () => undefined);

    await expect(
      deliver({ ...DESKTOP_CHROME, share }, 'travel-organizer_x_2026-12-09.docx'),
    ).resolves.toBe('downloaded');

    expect(share).not.toHaveBeenCalled();
    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(clicked).toHaveLength(1);
    expect(clicked[0].download).toBe('travel-organizer_x_2026-12-09.docx');
    expect(clicked[0].getAttribute('href')).toBe('blob:test-url');
    expect(clicked[0].isConnected).toBe(false);
    expect(revokeObjectURL).not.toHaveBeenCalled();

    vi.advanceTimersByTime(BLOB_URL_LIFETIME_MS);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:test-url');
  });

  it.each([
    ['a phone', ANDROID_PHONE],
    ['a tablet', IPAD],
  ])('opens the share sheet with the file on %s', async (_name, device) => {
    const share = vi.fn<Share>(async () => undefined);

    await expect(deliver({ ...device, share })).resolves.toBe('shared');

    const file = share.mock.calls[0][0]!.files![0];
    expect(file.name).toBe('viaggio.pdf');
    expect(file.type).toBe('application/pdf');
    expect(clicked).toEqual([]);
  });

  it('downloads on a phone whose browser cannot share files', async () => {
    const share = vi.fn<Share>(async () => undefined);
    await expect(deliver({ ...IPHONE, canShare: false, share })).resolves.toBe('downloaded');
    expect(share).not.toHaveBeenCalled();
    expect(clicked).toHaveLength(1);
  });

  it('treats a dismissed share sheet as a cancellation, not an error, and downloads nothing', async () => {
    const share: Share = async () => {
      throw new DOMException('Share canceled', 'AbortError');
    };
    await expect(deliver({ ...IPHONE, share })).resolves.toBe('cancelled');
    expect(clicked).toEqual([]);
  });

  it.each(['NotAllowedError', 'DataError', 'TypeError'])(
    'falls back to a download when sharing fails (%s)',
    async (name) => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const share: Share = async () => {
        throw new DOMException('Share failed', name);
      };
      await expect(deliver({ ...ANDROID_PHONE, share })).resolves.toBe('downloaded');
      expect(clicked).toHaveLength(1);
    },
  );

  it('rejects when the download itself fails', async () => {
    createObjectURL.mockImplementation(() => {
      throw new Error('Out of memory');
    });
    await expect(deliver(DESKTOP_CHROME)).rejects.toThrow('Out of memory');
  });
});

/**
 * Every export (trip page, trip list, selection, "Esporta e cancella", JSON backup)
 * reaches the user through ONE function: deliverFile, called only by
 * FileDeliveryService, itself used only by TripExportService. This fails when a
 * second place starts sharing or downloading files on its own.
 */
describe('file delivery call sites', () => {
  const APP = 'src/app';
  const sources = readdirSync(APP, { recursive: true, encoding: 'utf8' })
    .map((path) => path.replaceAll('\\', '/'))
    .filter((path) => /\.(ts|html)$/.test(path) && !path.endsWith('.spec.ts'))
    .map((path) => ({ path, text: readFileSync(join(APP, path), 'utf8') }));

  const filesMatching = (pattern: RegExp) =>
    sources.filter(({ text }) => pattern.test(text)).map(({ path }) => path);

  it('reads the app sources', () => {
    expect(sources.length).toBeGreaterThan(50);
  });

  it.each([
    ['navigator.share / canShare', /\b(share|canShare)\s*\(|navigator\s*\.\s*(share|canShare)\b/],
    ['Blob URLs', /\b(createObjectURL|revokeObjectURL)\b/],
    ['download links', /\.download\s*=|['"]download['"]\s*[,)]|\[?(attr\.)?download\]?\s*=\s*["']/],
  ])('%s appear only in file-delivery.util.ts', (_name, pattern) => {
    expect(filesMatching(pattern)).toEqual(['core/export/file-delivery.util.ts']);
  });

  it('deliverFile is called only by FileDeliveryService', () => {
    expect(filesMatching(/\bdeliverFile\b/)).toEqual([
      'core/export/file-delivery.service.ts',
      'core/export/file-delivery.util.ts',
    ]);
  });

  it('FileDeliveryService is used only by TripExportService (and the UI test fake)', () => {
    expect(filesMatching(/\bFileDeliveryService\b/).sort()).toEqual([
      'core/export/file-delivery.service.ts',
      'features/trips/export/export-fakes.fixture.ts',
      'features/trips/export/trip-export.service.ts',
    ]);
    expect(filesMatching(/\.deliver\s*\(/)).toEqual([
      'features/trips/export/trip-export.service.ts',
    ]);
  });
});
