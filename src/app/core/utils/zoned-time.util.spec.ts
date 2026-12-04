import {
  daysBetween,
  instantOf,
  isValidTime,
  localDateOf,
  nextOccurrence,
  utcOffsetMinutes,
} from './zoned-time.util';

const utc = (iso: string) => Date.parse(iso);

describe('isValidTime', () => {
  it('accepts 24-hour HH:mm only', () => {
    expect(isValidTime('00:00')).toBe(true);
    expect(isValidTime('23:59')).toBe(true);
    expect(isValidTime('24:00')).toBe(false);
    expect(isValidTime('7:30')).toBe(false);
    expect(isValidTime('07:60')).toBe(false);
    expect(isValidTime('')).toBe(false);
    expect(isValidTime(null)).toBe(false);
  });
});

describe('utcOffsetMinutes', () => {
  it('follows each zone and its DST rules', () => {
    expect(utcOffsetMinutes(utc('2026-01-15T12:00:00Z'), 'Europe/Rome')).toBe(60);
    expect(utcOffsetMinutes(utc('2026-07-15T12:00:00Z'), 'Europe/Rome')).toBe(120);
    expect(utcOffsetMinutes(utc('2026-07-15T12:00:00Z'), 'America/New_York')).toBe(-240);
    expect(utcOffsetMinutes(utc('2026-07-15T12:00:00Z'), 'Asia/Kolkata')).toBe(330);
  });
});

describe('instantOf', () => {
  it('interprets the time in the given zone', () => {
    expect(instantOf('2026-05-10', '10:00', 'Europe/Rome')).toBe(utc('2026-05-10T08:00:00Z'));
    expect(instantOf('2026-05-10', '10:00', 'America/New_York')).toBe(utc('2026-05-10T14:00:00Z'));
  });

  it('moves a time inside a spring-forward gap forward by the gap', () => {
    // Europe/Rome, 2026-03-29: 02:00 CET -> 03:00 CEST, so 02:30 does not exist.
    expect(instantOf('2026-03-29', '02:30', 'Europe/Rome')).toBe(utc('2026-03-29T01:30:00Z'));
  });

  it('takes the earlier instant of a time repeated by a fall-back', () => {
    // Europe/Rome, 2026-10-25: 03:00 CEST -> 02:00 CET, so 02:30 happens twice.
    expect(instantOf('2026-10-25', '02:30', 'Europe/Rome')).toBe(utc('2026-10-25T00:30:00Z'));
  });

  it('rejects invalid input', () => {
    expect(() => instantOf('2026-05-10', '25:00', 'Europe/Rome')).toThrow(RangeError);
    expect(() => instantOf('10/05/2026', '10:00', 'Europe/Rome')).toThrow(RangeError);
    expect(() => instantOf('2026-05-10', '10:00', 'Mars/Olympus')).toThrow(RangeError);
  });
});

describe('nextOccurrence', () => {
  it('returns the same day when the time is later', () => {
    const after = utc('2026-05-10T08:00:00Z'); // 10:00 in Rome
    expect(nextOccurrence(after, '11:15', 'Europe/Rome')).toBe(utc('2026-05-10T09:15:00Z'));
  });

  it('is strictly after: the same wall-clock time means the next day', () => {
    const after = utc('2026-05-10T08:00:00Z');
    expect(nextOccurrence(after, '10:00', 'Europe/Rome')).toBe(utc('2026-05-11T08:00:00Z'));
  });

  it('rolls over midnight', () => {
    const after = utc('2026-05-10T21:30:00Z'); // 23:30 in Rome
    expect(nextOccurrence(after, '00:35', 'Europe/Rome')).toBe(utc('2026-05-10T22:35:00Z'));
  });

  it('uses the local date of the target zone', () => {
    // 22:00 in New York is already 04:00 of the next day in Rome.
    const after = utc('2026-05-11T02:00:00Z');
    expect(nextOccurrence(after, '08:00', 'Europe/Rome')).toBe(utc('2026-05-11T06:00:00Z'));
  });

  it('picks the second occurrence of a repeated time when the first is not after', () => {
    // 02:30 CEST (00:30Z) has passed; 02:30 CET (01:30Z) is the next one.
    const after = utc('2026-10-25T00:45:00Z');
    expect(nextOccurrence(after, '02:30', 'Europe/Rome')).toBe(utc('2026-10-25T01:30:00Z'));
  });
});

describe('localDateOf / daysBetween', () => {
  it('gives the calendar date in a zone', () => {
    const instant = utc('2026-05-10T23:30:00Z');
    expect(localDateOf(instant, 'Europe/Rome')).toBe('2026-05-11');
    expect(localDateOf(instant, 'America/New_York')).toBe('2026-05-10');
  });

  it('counts calendar days', () => {
    expect(daysBetween('2026-05-10', '2026-05-11')).toBe(1);
    expect(daysBetween('2026-05-10', '2026-05-10')).toBe(0);
    expect(daysBetween('2026-05-10', '2026-05-09')).toBe(-1);
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
  });
});
