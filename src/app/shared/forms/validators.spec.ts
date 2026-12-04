import { FormControl, FormGroup } from '@angular/forms';
import {
  dateRangeValidator,
  httpUrlValidator,
  integerValidator,
  requiredTrimmed,
} from './validators';

describe('requiredTrimmed', () => {
  it('rejects empty and whitespace-only values', () => {
    expect(requiredTrimmed(new FormControl(null))).toEqual({ required: true });
    expect(requiredTrimmed(new FormControl(''))).toEqual({ required: true });
    expect(requiredTrimmed(new FormControl('   '))).toEqual({ required: true });
  });

  it('accepts non-blank values', () => {
    expect(requiredTrimmed(new FormControl(' Roma '))).toBeNull();
    expect(requiredTrimmed(new FormControl(0))).toBeNull();
  });
});

describe('integerValidator', () => {
  it('accepts integers and empty values', () => {
    expect(integerValidator(new FormControl(1))).toBeNull();
    expect(integerValidator(new FormControl(12))).toBeNull();
    expect(integerValidator(new FormControl(null))).toBeNull();
  });

  it('rejects decimals', () => {
    expect(integerValidator(new FormControl(1.5))).toEqual({ integer: true });
  });
});

describe('httpUrlValidator', () => {
  it('accepts empty values and http(s) URLs', () => {
    expect(httpUrlValidator(new FormControl(''))).toBeNull();
    expect(httpUrlValidator(new FormControl('https://www.example.com/volo?id=1'))).toBeNull();
    expect(httpUrlValidator(new FormControl('http://example.com'))).toBeNull();
  });

  it('rejects other values', () => {
    expect(httpUrlValidator(new FormControl('example.com'))).toEqual({ url: true });
    expect(httpUrlValidator(new FormControl('javascript:alert(1)'))).toEqual({ url: true });
    expect(httpUrlValidator(new FormControl('ftp://example.com'))).toEqual({ url: true });
  });
});

describe('dateRangeValidator', () => {
  const group = (start: Date | null, end: Date | null) =>
    new FormGroup(
      { start: new FormControl(start), end: new FormControl(end) },
      { validators: dateRangeValidator('start', 'end') },
    );

  it('accepts a missing end date', () => {
    expect(group(new Date(2026, 4, 10), null).errors).toBeNull();
  });

  it('accepts an end date on or after the start date', () => {
    expect(group(new Date(2026, 4, 10), new Date(2026, 4, 10)).errors).toBeNull();
    expect(group(new Date(2026, 4, 10, 18), new Date(2026, 4, 10, 9)).errors).toBeNull();
    expect(group(new Date(2026, 4, 10), new Date(2026, 4, 11)).errors).toBeNull();
  });

  it('rejects an end date before the start date', () => {
    expect(group(new Date(2026, 4, 10), new Date(2026, 4, 9)).errors).toEqual({
      dateRange: true,
    });
  });

  it('ignores invalid dates', () => {
    expect(group(new Date(Number.NaN), new Date(2026, 4, 9)).errors).toBeNull();
  });
});
