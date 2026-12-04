import type { Airport } from '../models/airport.model';
import type { AirportDataset } from './airport-catalog';

/** Real airports (from the dataset) used by unit tests. */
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
    city: 'Rome',
    country: 'IT',
    tz: 'Europe/Rome',
  },
  PRG: {
    iata: 'PRG',
    name: 'Václav Havel Airport',
    city: 'Prague',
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
    city: 'London',
    country: 'GB',
    tz: 'Europe/London',
  },
  ZRH: {
    iata: 'ZRH',
    name: 'Zürich Airport',
    city: 'Zürich',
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

/** TEST_AIRPORTS in the format of public/data/airports.json. */
export function testAirportDataset(
  airports: readonly Airport[] = Object.values(TEST_AIRPORTS),
): AirportDataset {
  return {
    source: 'test',
    fields: ['iata', 'name', 'city', 'country', 'tz'],
    airports: airports.map((a) => [a.iata, a.name, a.city, a.country, a.tz]),
  };
}
