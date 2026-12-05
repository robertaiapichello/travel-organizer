import { DEFAULT_AUTHENTICATED_URL, safeReturnUrl } from './return-url.util';

describe('safeReturnUrl', () => {
  it('keeps in-app paths', () => {
    expect(safeReturnUrl('/trips/abc')).toBe('/trips/abc');
    expect(safeReturnUrl('/trips?x=1#y')).toBe('/trips?x=1#y');
  });

  it('falls back to the trip list for missing, external or login URLs', () => {
    for (const url of [
      undefined,
      null,
      '',
      'trips',
      'https://evil.example/',
      '//evil.example',
      '/\\evil.example',
      'javascript:alert(1)',
      '/login',
      '/login?returnUrl=%2Ftrips',
    ]) {
      expect(safeReturnUrl(url)).toBe(DEFAULT_AUTHENTICATED_URL);
    }
  });
});
