import { fromIsoDate, toIsoDate } from './iso-date.util';

describe('iso-date', () => {
  it('formats local dates without timezone shift', () => {
    expect(toIsoDate(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(toIsoDate(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });

  it('parses ISO dates to local midnight', () => {
    const date = fromIsoDate('2026-03-09');
    expect(date?.getFullYear()).toBe(2026);
    expect(date?.getMonth()).toBe(2);
    expect(date?.getDate()).toBe(9);
    expect(date?.getHours()).toBe(0);
  });

  it('returns null for missing or invalid input', () => {
    expect(fromIsoDate(undefined)).toBeNull();
    expect(fromIsoDate('')).toBeNull();
    expect(fromIsoDate('09/03/2026')).toBeNull();
    expect(fromIsoDate('2026-02-30')).toBeNull();
  });

  it('round-trips', () => {
    expect(toIsoDate(fromIsoDate('2024-02-29')!)).toBe('2024-02-29');
  });
});
