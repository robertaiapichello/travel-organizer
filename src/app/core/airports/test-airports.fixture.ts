import type { Airport } from '../models/airport.model';
import type { AirportDataset } from './airport-catalog.service';

/**
 * Real airports, as the dataset lists them (Italian city names where known), used by
 * unit tests.
 */
export const TEST_AIRPORTS = {
  BRI: {
    iata: 'BRI',
    name: 'Bari / Palese International Airport',
    city: 'Bari',
    country: 'IT',
    tz: 'Europe/Rome',
  },
  FCO: {
    iata: 'FCO',
    name: 'Leonardo Da Vinci (Fiumicino) International Airport',
    city: 'Roma',
    country: 'IT',
    tz: 'Europe/Rome',
  },
  PRG: {
    iata: 'PRG',
    name: 'Václav Havel Airport',
    city: 'Praga',
    country: 'CZ',
    tz: 'Europe/Prague',
  },
  JFK: {
    iata: 'JFK',
    name: 'John F Kennedy International Airport',
    city: 'New York',
    country: 'US',
    tz: 'America/New_York',
  },
  LHR: {
    iata: 'LHR',
    name: 'London Heathrow Airport',
    city: 'Londra',
    country: 'GB',
    tz: 'Europe/London',
  },
  ZRH: {
    iata: 'ZRH',
    name: 'Zürich Airport',
    city: 'Zurigo',
    country: 'CH',
    tz: 'Europe/Zurich',
  },
  DXB: {
    iata: 'DXB',
    name: 'Dubai International Airport',
    city: 'Dubai',
    country: 'AE',
    tz: 'Asia/Dubai',
  },
  BKK: {
    iata: 'BKK',
    name: 'Suvarnabhumi Airport',
    city: 'Bangkok',
    country: 'TH',
    tz: 'Asia/Bangkok',
  },
} satisfies Record<string, Airport>;

/** Search-only aliases of TEST_AIRPORTS (the English names), as in the dataset. */
export const TEST_AIRPORT_ALIASES: Readonly<Record<string, readonly string[]>> = {
  FCO: ['Rome'],
  PRG: ['Prague'],
  LHR: ['London'],
  ZRH: ['Zürich'],
};

/** Airports (TEST_AIRPORTS by default) in the format of public/data/airports.json. */
export function testAirportDataset(
  airports: readonly Airport[] = Object.values(TEST_AIRPORTS),
): AirportDataset {
  return {
    source: 'test',
    fields: ['iata', 'name', 'city', 'country', 'tz', 'aliases'],
    airports: airports.map((a) => [
      a.iata,
      a.name,
      a.city,
      a.country,
      a.tz,
      (TEST_AIRPORT_ALIASES[a.iata] ?? []).join('|'),
    ]),
  };
}

/**
 * More real airports for route tests (Sofia, Bucharest). Not part of
 * testAirportDataset(), so the search tests keep their dataset.
 */
export const ROUTE_TEST_AIRPORTS = {
  SOF: { iata: 'SOF', name: 'Sofia Airport', city: 'Sofia', country: 'BG', tz: 'Europe/Sofia' },
  OTP: {
    iata: 'OTP',
    name: 'Henri Coandă International Airport',
    city: 'Bucarest',
    country: 'RO',
    tz: 'Europe/Bucharest',
  },
} satisfies Record<string, Airport>;
