import { countryName } from '../airports/airport-format';
import { normalize } from '../airports/airport-search';
import type { Airport } from './airport.model';
import type { TripEntry } from './trip.model';

/*
 * Browsing helpers for the destinations (entries) of a trip: grouping, date-range
 * filter and text search. Dates are ISO yyyy-MM-dd strings, so they are compared and
 * sliced as strings: no Date objects, no time zones.
 */

/** A set of destinations sharing a month ("2027-02") or a day ("2027-02-12"). */
export interface EntryGroup {
  /** "yyyy-MM" for a month, "yyyy-MM-dd" for a day. */
  key: string;
  /** Italian label: "febbraio 2027" for a month, "ven 12 feb 2027" for a day. */
  label: string;
  entries: TripEntry[];
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Chronological order by departure date, then cheapest first. */
export function compareEntries(a: TripEntry, b: TripEntry): number {
  return a.departureDate.localeCompare(b.departureDate) || a.totalPrice - b.totalPrice;
}

/** A sorted copy (see compareEntries). */
export function sortEntries(entries: readonly TripEntry[]): TripEntry[] {
  return [...entries].sort(compareEntries);
}

// Labels are formatted at noon UTC of the date, in UTC: the result never depends on the
// device's time zone.
const MONTH_FORMAT = new Intl.DateTimeFormat('it', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const DAY_FORMAT = new Intl.DateTimeFormat('it', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

function utcNoon(year: string, month: string, day = '01'): number {
  return Date.UTC(Number(year), Number(month) - 1, Number(day), 12);
}

/** "2027-02" -> "febbraio 2027". */
export function monthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-');
  return MONTH_FORMAT.format(utcNoon(year, month));
}

/** "2027-02-12" -> "ven 12 feb 2027". */
export function dayLabel(isoDate: string): string {
  const [year, month, day] = isoDate.split('-');
  return DAY_FORMAT.format(utcNoon(year, month, day));
}

function groupBy(
  entries: readonly TripEntry[],
  keyOf: (entry: TripEntry) => string,
  labelOf: (key: string) => string,
): EntryGroup[] {
  const groups = new Map<string, TripEntry[]>();
  for (const entry of sortEntries(entries)) {
    const key = keyOf(entry);
    const group = groups.get(key);
    if (group) {
      group.push(entry);
    } else {
      groups.set(key, [entry]);
    }
  }
  // Entries were sorted by date, so the groups already are in chronological order.
  return [...groups].map(([key, items]) => ({ key, label: labelOf(key), entries: items }));
}

/** Groups by month of departure, chronologically; entries by date, then price. */
export function groupByMonth(entries: readonly TripEntry[]): EntryGroup[] {
  return groupBy(entries, (entry) => entry.departureDate.slice(0, 7), monthLabel);
}

/** Groups by day of departure, chronologically; entries by price. */
export function groupByDay(entries: readonly TripEntry[]): EntryGroup[] {
  return groupBy(entries, (entry) => entry.departureDate, dayLabel);
}

/** A valid ISO date, or undefined for a missing or malformed bound. */
function bound(date: string | null | undefined): string | undefined {
  return date && ISO_DATE.test(date) ? date : undefined;
}

/**
 * Keeps the entries departing between `from` and `to`, both inclusive. A missing (or
 * malformed) bound leaves that side open. Reversed bounds (from > to) are swapped,
 * so the range is the same whichever field the user filled first.
 */
export function filterByDateRange(
  entries: readonly TripEntry[],
  from?: string | null,
  to?: string | null,
): TripEntry[] {
  let [start, end] = [bound(from), bound(to)];
  if (start && end && start > end) {
    [start, end] = [end, start];
  }
  return entries.filter(
    (entry) => (!start || entry.departureDate >= start) && (!end || entry.departureDate <= end),
  );
}

/** Snapshot fields of an airport that search looks at, normalised. */
function airportTexts(airport: Airport): string[] {
  const aliases = (airport as Airport & { aliases?: readonly string[] }).aliases ?? [];
  return [airport.iata, airport.city, airport.name, countryName(airport.country), ...aliases];
}

function searchableTexts(entry: TripEntry): string[] {
  const stopovers = [entry.outbound, entry.inbound].flatMap((leg) =>
    (leg?.stopovers ?? []).map((stop) => stop.airport),
  );
  return [entry.origin, entry.destination, ...stopovers]
    .flatMap(airportTexts)
    .concat(entry.notes ?? '')
    .map(normalize)
    .filter(Boolean);
}

/** The query's words, normalised; empty for a blank query. */
export function queryWords(query: string): string[] {
  return normalize(query).split(/\s+/).filter(Boolean);
}

/**
 * Case- and accent-insensitive search: keeps the entries where ANY word of the query
 * occurs in the origin, destination or stopover airports (IATA code, city, name,
 * Italian country name and any alias the snapshot carries) or in the notes. A blank
 * query keeps everything.
 */
export function searchEntries(entries: readonly TripEntry[], query: string): TripEntry[] {
  const words = queryWords(query);
  if (!words.length) {
    return [...entries];
  }
  return entries.filter((entry) => {
    const texts = searchableTexts(entry);
    return words.some((word) => texts.some((text) => text.includes(word)));
  });
}
