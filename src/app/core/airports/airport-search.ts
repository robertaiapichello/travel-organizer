import type { Airport } from '../models/airport.model';
import { countryName } from './airport-format';

export const MAX_AIRPORT_OPTIONS = 8;

/** An airport with its searchable fields pre-normalised (see normalize()). */
export interface IndexedAirport {
  airport: Airport;
  iata: string;
  city: string;
  name: string;
  country: string;
}

/** Lower case, without accents and surrounding spaces: "  Zürich " -> "zurich". */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

/** Pre-computes the normalised fields once, so each search is a plain scan. */
export function indexAirports(airports: readonly Airport[]): IndexedAirport[] {
  return airports.map((airport) => ({
    airport,
    iata: normalize(airport.iata),
    city: normalize(airport.city),
    name: normalize(airport.name),
    country: normalize(countryName(airport.country)),
  }));
}

/** 0 = exact IATA code, 1 = city prefix, 2 = any other match, -1 = no match. */
function rank(entry: IndexedAirport, query: string): number {
  if (entry.iata === query) {
    return 0;
  }
  if (entry.city.startsWith(query)) {
    return 1;
  }
  const matches =
    entry.iata.startsWith(query) ||
    entry.city.includes(query) ||
    entry.name.includes(query) ||
    entry.country.includes(query);
  return matches ? 2 : -1;
}

/**
 * Case- and accent-insensitive search on IATA code, city, name and (Italian) country
 * name. Exact IATA match first, then city prefix matches, then the rest; within a
 * group by city, then IATA code. At most `limit` results; none for a blank query.
 */
export function searchAirports(
  index: readonly IndexedAirport[],
  query: string,
  limit = MAX_AIRPORT_OPTIONS,
): Airport[] {
  const q = normalize(query);
  if (!q) {
    return [];
  }
  const hits: { entry: IndexedAirport; rank: number }[] = [];
  for (const entry of index) {
    const r = rank(entry, q);
    if (r >= 0) {
      hits.push({ entry, rank: r });
    }
  }
  hits.sort(
    (a, b) =>
      a.rank - b.rank ||
      a.entry.city.localeCompare(b.entry.city) ||
      a.entry.iata.localeCompare(b.entry.iata),
  );
  return hits.slice(0, limit).map((hit) => hit.entry.airport);
}
