import type { Airport } from '../models/airport.model';
import { airportCity, countryName } from './airport-format.util';

export const MAX_AIRPORT_OPTIONS = 8;

/** An airport as listed in the dataset: the snapshot fields plus search-only aliases. */
export type DatasetAirport = Airport & {
  /** Other names of the city, e.g. the English "Rome" when `city` is "Roma". */
  aliases?: readonly string[];
};

/** An airport with its searchable fields pre-normalised (see normalize()). */
export interface IndexedAirport {
  /** The snapshot stored in entries when picked: never carries the aliases. */
  airport: Airport;
  iata: string;
  city: string;
  /** The city as displayed in the options (the airport name when there is no city). */
  shownCity: string;
  /** City aliases; they rank like the city, but after a displayed-city match. */
  aliases: string[];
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
export function indexAirports(airports: readonly DatasetAirport[]): IndexedAirport[] {
  return airports.map(({ aliases = [], ...airport }) => ({
    airport,
    iata: normalize(airport.iata),
    city: normalize(airport.city),
    shownCity: normalize(airportCity(airport)),
    aliases: aliases.map(normalize).filter(Boolean),
    name: normalize(airport.name),
    country: normalize(countryName(airport.country)),
  }));
}

/** 0 = exact IATA code, 1 = city (or alias) prefix, 2 = any other match, -1 = no match. */
function rank(entry: IndexedAirport, query: string): number {
  if (entry.iata === query) {
    return 0;
  }
  if (entry.city.startsWith(query) || entry.aliases.some((alias) => alias.startsWith(query))) {
    return 1;
  }
  const matches =
    entry.iata.startsWith(query) ||
    entry.city.includes(query) ||
    entry.aliases.some((alias) => alias.includes(query)) ||
    entry.name.includes(query) ||
    entry.country.includes(query);
  return matches ? 2 : -1;
}

/**
 * True when the DISPLAYED city contains the query, so the user sees why the airport is
 * listed. False when it matches only through an alias (e.g. IBR, "Omitama", whose
 * alias is "Tokyo"), its name or its country.
 */
function isShownCityMatch(entry: IndexedAirport, query: string): boolean {
  return entry.shownCity.includes(query);
}

/** True when the whole city name or an alias is the query ("roma", not "romagna"). */
function isFullNameMatch(entry: IndexedAirport, query: string): boolean {
  return entry.city === query || entry.aliases.includes(query);
}

/**
 * Case- and accent-insensitive search on IATA code, city (Italian where known) and its
 * aliases (e.g. the English name), airport name and Italian country name. Exact IATA
 * match first, then city or alias prefix matches, then the rest. Within a group:
 * airports whose displayed city matches come before those matching only through an
 * alias (so "Tokyo" lists HND and NRT before IBR, "New York" lists JFK and LGA before
 * EWR, "Newark"); then a whole city or alias match (so "Roma" lists Rome before Forlì,
 * whose alias is "Romagna"); then by city and IATA code. At most `limit` results;
 * none for a blank query.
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
  const hits: { entry: IndexedAirport; rank: number; shown: boolean; full: boolean }[] = [];
  for (const entry of index) {
    const r = rank(entry, q);
    if (r >= 0) {
      hits.push({
        entry,
        rank: r,
        shown: isShownCityMatch(entry, q),
        full: isFullNameMatch(entry, q),
      });
    }
  }
  hits.sort(
    (a, b) =>
      a.rank - b.rank ||
      Number(b.shown) - Number(a.shown) ||
      Number(b.full) - Number(a.full) ||
      a.entry.city.localeCompare(b.entry.city) ||
      a.entry.iata.localeCompare(b.entry.iata),
  );
  return hits.slice(0, limit).map((hit) => hit.entry.airport);
}
