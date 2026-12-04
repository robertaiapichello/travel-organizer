import {
  countDestinations,
  isValidAdults,
  isValidDateRange,
  pricePerAdult,
  roundToCents,
} from './trip-rules';

describe('pricePerAdult', () => {
  it('returns the total unchanged when adults = 1', () => {
    expect(pricePerAdult(123.45, 1)).toBe(123.45);
    expect(pricePerAdult(0, 1)).toBe(0);
  });

  it('divides the total by the number of adults', () => {
    expect(pricePerAdult(300, 2)).toBe(150);
    expect(pricePerAdult(99.9, 3)).toBe(33.3);
  });

  it('rounds to 2 decimals', () => {
    expect(pricePerAdult(100, 3)).toBe(33.33);
    expect(pricePerAdult(200, 3)).toBe(66.67);
    expect(pricePerAdult(10, 6)).toBe(1.67);
  });

  it('rounds half up despite floating point representation', () => {
    // 10.01 / 2 = 5.005, which is 5.00499999... in binary floating point.
    expect(pricePerAdult(10.01, 2)).toBe(5.01);
    expect(pricePerAdult(1.005, 1)).toBe(1.01);
  });

  it('rejects invalid adults', () => {
    expect(() => pricePerAdult(100, 0)).toThrow(RangeError);
    expect(() => pricePerAdult(100, -1)).toThrow(RangeError);
    expect(() => pricePerAdult(100, 1.5)).toThrow(RangeError);
    expect(() => pricePerAdult(100, Number.NaN)).toThrow(RangeError);
  });
});

describe('roundToCents', () => {
  it('rounds to the nearest cent', () => {
    expect(roundToCents(1.234)).toBe(1.23);
    expect(roundToCents(1.235)).toBe(1.24);
    expect(roundToCents(0.1 + 0.2)).toBe(0.3);
  });
});

describe('isValidAdults', () => {
  it('accepts integers >= 1 only', () => {
    expect(isValidAdults(1)).toBe(true);
    expect(isValidAdults(8)).toBe(true);
    expect(isValidAdults(0)).toBe(false);
    expect(isValidAdults(2.5)).toBe(false);
  });
});

describe('isValidDateRange', () => {
  it('accepts a missing return date', () => {
    expect(isValidDateRange('2026-05-10')).toBe(true);
  });

  it('accepts a return on or after departure', () => {
    expect(isValidDateRange('2026-05-10', '2026-05-10')).toBe(true);
    expect(isValidDateRange('2026-05-10', '2026-06-01')).toBe(true);
  });

  it('rejects a return before departure', () => {
    expect(isValidDateRange('2026-05-10', '2026-05-09')).toBe(false);
  });
});

describe('countDestinations', () => {
  it('counts distinct destinations ignoring case and spaces', () => {
    expect(countDestinations([])).toBe(0);
    expect(
      countDestinations([
        { destination: 'Roma' },
        { destination: ' roma ' },
        { destination: 'Bari' },
      ]),
    ).toBe(2);
  });
});
