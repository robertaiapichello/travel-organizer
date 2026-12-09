import { countryName } from '../airports/airport-format.util';
import { normalize } from '../airports/airport-search.util';
import type { Airport } from './airport.model';
import type { TripEntry } from './trip.model';

/*
 * Browsing helpers for the destinations (entries) of a trip: grouping, date-range
 * filter and text search. Dates are ISO yyyy-MM-dd strings, so they are compared and
 * sliced as strings: no Date objects, no time zones.
 */

/** A set of destinations sharing a month ("2027-02") or a year ("2027"). */
export interface EntryGroup {
  /** "yyyy-MM" for a month, "yyyy" for a year. */
  key: string;
  /** Italian label: "febbraio 2027" for a month, "2027" for a year. */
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
function utcNoon(year: string, month: string): number {
  return Date.UTC(Number(year), Number(month) - 1, 1, 12);
}

/** "2027-02" -> "febbraio 2027". */
export function monthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-');
  return MONTH_FORMAT.format(utcNoon(year, month));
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

/** Groups by year of departure ("2027"), chronologically; entries by date, then price. */
export function groupByYear(entries: readonly TripEntry[]): EntryGroup[] {
  return groupBy(
    entries,
    (entry) => entry.departureDate.slice(0, 4),
    (year) => year,
  );
}

/** How the destinations of a trip are grouped. */
export type EntryGrouping = 'none' | 'month' | 'year';

/**
 * Accepted stored groupings. A value written by an older version (e.g. the removed
 * "day") is not listed, so it falls back to the default.
 */
export const ENTRY_GROUPINGS: readonly EntryGrouping[] = ['none', 'month', 'year'];

export const DEFAULT_ENTRY_GROUPING: EntryGrouping = 'none';

/**
 * localStorage key (see storedChoice) of the per-device grouping of the trip page, also
 * used by the exports of the trip list. The former view-mode key ("trip-detail.view")
 * is no longer read nor written: cards are the only view.
 */
export const ENTRY_GROUPING_KEY = 'trip-detail.grouping';

/**
 * The entries grouped as the trip page shows them: by month, by year, or (for 'none')
 * a single group with key 'all' and an empty label. Entries are sorted by date, then
 * price; an empty input gives no groups.
 */
export function groupEntries(entries: readonly TripEntry[], grouping: EntryGrouping): EntryGroup[] {
  if (!entries.length) {
    return [];
  }
  switch (grouping) {
    case 'month':
      return groupByMonth(entries);
    case 'year':
      return groupByYear(entries);
    default:
      return [{ key: 'all', label: '', entries: sortEntries(entries) }];
  }
}

/** A valid ISO date, or undefined for a missing or malformed bound. */
function bound(date: string | null | undefined): string | undefined {
  return date && ISO_DATE.test(date) ? date : undefined;
}

/**
 * The effective bounds of a date range: a missing or malformed bound is left out
 * (open on that side), reversed bounds (from > to) are swapped, so the range is the
 * same whichever field the user filled first.
 */
export function normalizeDateRange(
  from?: string | null,
  to?: string | null,
): { from?: string; to?: string } {
  let [start, end] = [bound(from), bound(to)];
  if (start && end && start > end) {
    [start, end] = [end, start];
  }
  return { from: start, to: end };
}

/**
 * Keeps the entries departing between `from` and `to`, both inclusive (see
 * normalizeDateRange for missing, malformed and reversed bounds).
 */
export function filterByDateRange(
  entries: readonly TripEntry[],
  from?: string | null,
  to?: string | null,
): TripEntry[] {
  const { from: start, to: end } = normalizeDateRange(from, to);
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

/** The filters of the trip page: text search and departure date range (ISO dates). */
export interface EntryFilters {
  query: string;
  from: string | null;
  to: string | null;
}

export const NO_ENTRY_FILTERS: EntryFilters = { query: '', from: null, to: null };

/** True when the search or either valid bound of the date range filters something. */
export function hasActiveEntryFilters(filters: EntryFilters): boolean {
  const range = normalizeDateRange(filters.from, filters.to);
  return queryWords(filters.query).length > 0 || !!range.from || !!range.to;
}

/** Search AND date range: the destinations the trip page shows. */
export function filterEntries(entries: readonly TripEntry[], filters: EntryFilters): TripEntry[] {
  return filterByDateRange(searchEntries(entries, filters.query), filters.from, filters.to);
}
