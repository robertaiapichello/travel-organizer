/**
 * Wall-clock times in IANA time zones, implemented with Intl only.
 *
 * Instants are epoch milliseconds (UTC). Nothing here uses the browser's own time zone:
 * every conversion names its zone explicitly.
 */

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;
const HH_MM = /^([01]\d|2[0-3]):([0-5]\d)$/;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True for a valid 24-hour "HH:mm" time. */
export function isValidTime(time: string | null | undefined): time is string {
  return !!time && HH_MM.test(time);
}

function parseTime(time: string): { hours: number; minutes: number } {
  const match = HH_MM.exec(time);
  if (!match) {
    throw new RangeError(`Invalid time "${time}", expected HH:mm`);
  }
  return { hours: Number(match[1]), minutes: Number(match[2]) };
}

function parseDate(date: string): { year: number; month: number; day: number } {
  const match = ISO_DATE.exec(date);
  if (!match) {
    throw new RangeError(`Invalid date "${date}", expected yyyy-MM-dd`);
  }
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    // Throws a RangeError for an unknown zone.
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    formatters.set(timeZone, f);
  }
  return f;
}

/**
 * The wall clock shown in `timeZone` at `instant`, encoded as epoch milliseconds
 * "as if it were UTC" (so date arithmetic on it is plain arithmetic).
 */
function localClock(instant: number, timeZone: string): number {
  const parts: Record<string, number> = {};
  for (const part of formatter(timeZone).formatToParts(instant)) {
    if (part.type !== 'literal') {
      parts[part.type] = Number(part.value);
    }
  }
  return Date.UTC(
    parts['year'],
    parts['month'] - 1,
    parts['day'],
    parts['hour'],
    parts['minute'],
    parts['second'],
  );
}

/** UTC offset of `timeZone` at `instant`, in minutes (e.g. 120 for Europe/Rome in summer). */
export function utcOffsetMinutes(instant: number, timeZone: string): number {
  const wholeSeconds = Math.floor(instant / 1000) * 1000;
  return Math.round((localClock(wholeSeconds, timeZone) - wholeSeconds) / MINUTE_MS);
}

/**
 * Instants at which `timeZone` shows the wall clock `local` (encoded as by localClock),
 * ascending: one normally, two in a DST overlap. In a DST gap the wall clock does not
 * exist and, like Temporal's "compatible" disambiguation, it is moved forward by the
 * gap (02:30 on a spring-forward night becomes 03:30).
 *
 * Assumes at most one offset change within a day of `local`, true for real zones.
 */
function instantsAt(local: number, timeZone: string): number[] {
  const offsetBefore = utcOffsetMinutes(local - DAY_MS, timeZone);
  const offsetAfter = utcOffsetMinutes(local + DAY_MS, timeZone);
  const candidates = [...new Set([offsetBefore, offsetAfter])]
    .map((offset) => local - offset * MINUTE_MS)
    .filter((instant) => localClock(instant, timeZone) === local)
    .sort((a, b) => a - b);
  return candidates.length ? candidates : [local - offsetBefore * MINUTE_MS];
}

/** The instant of `time` on `date` in `timeZone` (the earlier one if the time occurs twice). */
export function instantOf(date: string, time: string, timeZone: string): number {
  const { year, month, day } = parseDate(date);
  const { hours, minutes } = parseTime(time);
  return instantsAt(Date.UTC(year, month - 1, day, hours, minutes), timeZone)[0];
}

/**
 * The FIRST instant strictly after `after` at which `timeZone` shows `time`. This is
 * how the times of a flight are chained without explicit dates: overnight flights
 * and time-zone changes are handled by construction, but a gap longer than 24 h
 * between two consecutive times cannot be expressed.
 */
export function nextOccurrence(after: number, time: string, timeZone: string): number {
  const { hours, minutes } = parseTime(time);
  const today = localClock(after, timeZone);
  const midnight = today - (today % DAY_MS);
  // Two days ahead is always enough; the third guards against DST edge cases.
  for (let days = 0; days <= 2; days++) {
    const local = midnight + days * DAY_MS + (hours * 60 + minutes) * MINUTE_MS;
    const next = instantsAt(local, timeZone).find((instant) => instant > after);
    if (next !== undefined) {
      return next;
    }
  }
  throw new Error(`No occurrence of ${time} in ${timeZone} after ${new Date(after).toISOString()}`);
}

/** The calendar date (yyyy-MM-dd) shown in `timeZone` at `instant`. */
export function localDateOf(instant: number, timeZone: string): string {
  return new Date(localClock(instant, timeZone)).toISOString().slice(0, 10);
}

/** Whole calendar days from date `from` to date `to` (both yyyy-MM-dd); negative if before. */
export function daysBetween(from: string, to: string): number {
  const a = parseDate(from);
  const b = parseDate(to);
  return Math.round(
    (Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) / DAY_MS,
  );
}

/** Minutes from instant `from` to instant `to`. */
export function minutesBetween(from: number, to: number): number {
  return Math.round((to - from) / MINUTE_MS);
}
