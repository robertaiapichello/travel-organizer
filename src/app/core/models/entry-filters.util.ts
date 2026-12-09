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
  /** Every entry of the section, in the chosen sort order. */
  entries: TripEntry[];
  /** The same entries as shown: plain entries and route groups (see groupRoutes). */
  items: EntryItem[];
}

/**
 * One item of a section: a plain entry, or a route group of at least two entries
 * with the same route, journey type and month of departure (see routeKey).
 */
export type EntryItem =
  | { kind: 'entry'; key: string; entry: TripEntry }
  | { kind: 'route'; key: string; entries: TripEntry[] };

/** How the destinations of a trip are sorted inside each section. */
export type EntrySort = 'date' | 'price';

/** Accepted stored sorts; anything else falls back to the default. */
export const ENTRY_SORTS: readonly EntrySort[] = ['date', 'price'];

export const DEFAULT_ENTRY_SORT: EntrySort = 'date';

/** localStorage key (see storedChoice) of the per-device sort of the trip page. */
export const ENTRY_SORT_KEY = 'trip-detail.sort';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Chronological order by departure date, then cheapest first. */
export function compareEntries(a: TripEntry, b: TripEntry): number {
  return a.departureDate.localeCompare(b.departureDate) || a.totalPrice - b.totalPrice;
}

/**
 * Cheapest price per adult first, ties broken by departure date. Every entry of a
 * trip shares the trip's adults, so comparing the totals gives the same order as
 * comparing the prices per adult, without their rounding.
 */
export function compareEntriesByPrice(a: TripEntry, b: TripEntry): number {
  return a.totalPrice - b.totalPrice || a.departureDate.localeCompare(b.departureDate);
}

/** The comparator of a sort. */
export function entryComparator(sort: EntrySort): (a: TripEntry, b: TripEntry) => number {
  return sort === 'price' ? compareEntriesByPrice : compareEntries;
}

/** A sorted copy, by date (default) or by price (see entryComparator). */
export function sortEntries(entries: readonly TripEntry[], sort: EntrySort = 'date'): TripEntry[] {
  return [...entries].sort(entryComparator(sort));
}

/** One-way (no inbound leg) or round trip (an inbound leg). */
export type JourneyType = 'one-way' | 'round-trip';

export function journeyType(entry: Pick<TripEntry, 'inbound'>): JourneyType {
  return entry.inbound ? 'round-trip' : 'one-way';
}

/**
 * "BRI>OTP|one-way|2026-12": entries with the same key form one route group: same
 * origin and destination airports, same journey type and same YEAR AND MONTH of
 * departure. A group therefore never spans two months, nor the same month of two years.
 */
export function routeKey(entry: TripEntry): string {
  return [
    `${entry.origin.iata}>${entry.destination.iata}`,
    journeyType(entry),
    entry.departureDate.slice(0, 7),
  ].join('|');
}

/**
 * The entries as shown: entries sharing a routeKey are merged into one route group,
 * a lone entry stays a plain entry. Inside a group the entries follow `sort`; the
 * items are ordered by their first entry under the same sort (the earliest for the
 * date sort, the cheapest for the price sort).
 */
export function groupRoutes(entries: readonly TripEntry[], sort: EntrySort = 'date'): EntryItem[] {
  const compare = entryComparator(sort);
  const routes = new Map<string, TripEntry[]>();
  for (const entry of sortEntries(entries, sort)) {
    const key = routeKey(entry);
    const route = routes.get(key);
    if (route) {
      route.push(entry);
    } else {
      routes.set(key, [entry]);
    }
  }
  // Entries were sorted, so each group's first entry is its best one; groups are
  // created in the order of their first entry, which is already the right order.
  return [...routes].map(([key, items]): EntryItem => {
    items.sort(compare);
    return items.length === 1
      ? { kind: 'entry', key: items[0].id, entry: items[0] }
      : { kind: 'route', key, entries: items };
  });
}

/** The entries of an item: one for a plain entry, every option of a route group. */
export function itemEntries(item: EntryItem): TripEntry[] {
  return item.kind === 'entry' ? [item.entry] : item.entries;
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

function section(key: string, label: string, entries: TripEntry[], sort: EntrySort): EntryGroup {
  const sorted = sortEntries(entries, sort);
  return { key, label, entries: sorted, items: groupRoutes(sorted, sort) };
}

function groupBy(
  entries: readonly TripEntry[],
  keyOf: (entry: TripEntry) => string,
  labelOf: (key: string) => string,
  sort: EntrySort,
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
  return [...groups].map(([key, items]) => section(key, labelOf(key), items, sort));
}

/** Groups by month of departure, chronologically; entries by `sort` (date by default). */
export function groupByMonth(
  entries: readonly TripEntry[],
  sort: EntrySort = 'date',
): EntryGroup[] {
  return groupBy(entries, (entry) => entry.departureDate.slice(0, 7), monthLabel, sort);
}

/** Groups by year of departure ("2027"), chronologically; entries by `sort`. */
export function groupByYear(entries: readonly TripEntry[], sort: EntrySort = 'date'): EntryGroup[] {
  return groupBy(
    entries,
    (entry) => entry.departureDate.slice(0, 4),
    (year) => year,
    sort,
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
 * The entries grouped as the trip page shows them: sections by month, by year, or (for
 * 'none') a single section with key 'all' and an empty label, always in chronological
 * order. Inside each section the entries follow `sort` (date, then price by default)
 * and are merged into route groups (see groupRoutes). An empty input gives no sections.
 */
export function groupEntries(
  entries: readonly TripEntry[],
  grouping: EntryGrouping,
  sort: EntrySort = 'date',
): EntryGroup[] {
  if (!entries.length) {
    return [];
  }
  switch (grouping) {
    case 'month':
      return groupByMonth(entries, sort);
    case 'year':
      return groupByYear(entries, sort);
    default:
      return [section('all', '', [...entries], sort)];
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
