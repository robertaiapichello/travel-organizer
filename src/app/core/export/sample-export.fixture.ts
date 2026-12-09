import { TEST_AIRPORTS } from '../airports/test-airports.fixture';
import { testEntryDraft, testLeg } from '../models/test-entries.fixture';
import type { Trip, TripEntry } from '../models/trip.model';
import type { ExportDocument } from './export-document.model';
import { buildExportDocument } from './export-document.util';

function entry(id: string, overrides: Partial<TripEntry> = {}): TripEntry {
  return { ...testEntryDraft(), id, ...overrides };
}

/**
 * Trips exercising every part of an export: accents, "€", stopovers, an overnight
 * "+1" arrival, unknown stopovers, multi-line notes, links, one-way and round trips,
 * and a route group (two options of the same route in the same month).
 */
export function sampleTrips(): Trip[] {
  return [
    {
      id: 'praga',
      name: 'Città d’Europa: Praga & Zurigo',
      status: 'organized',
      adults: 3,
      notes: 'Perché no?\nPrenotare il castello «Hradčany» — è necessario.',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      entries: [
        entry('via-zurigo', {
          outbound: {
            direct: false,
            departureTime: '07:00',
            arrivalTime: '11:10',
            stopovers: [
              { airport: TEST_AIRPORTS.ZRH, arrivalTime: '08:40', departureTime: '10:00' },
            ],
          },
          totalPrice: 1234.56,
          baggage: 'both',
          notes: 'Volo più economico, però lungo',
          link: 'https://example.com/voli?da=BRI&a=PRG',
        }),
        // Same route, journey type and month as "via-zurigo": a route group of 2 options.
        entry('alternativa', {
          departureDate: '2026-05-20',
          returnDate: '2026-05-27',
          totalPrice: 450,
          notes: 'Diretto, più comodo',
        }),
        entry('scali-ignoti', {
          departureDate: '2026-06-01',
          returnDate: '2026-06-08',
          outbound: { ...testLeg('06:00', '13:00'), direct: false },
        }),
      ],
    },
    {
      id: 'bangkok',
      name: 'Thailandia',
      status: 'to-organize',
      adults: 2,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      entries: [
        entry('notte', {
          origin: TEST_AIRPORTS.FCO,
          destination: TEST_AIRPORTS.BKK,
          departureDate: '2027-02-10',
          returnDate: undefined,
          inbound: undefined,
          outbound: testLeg('22:00', '16:00'),
          totalPrice: 999.99,
          baggage: 'none',
        }),
      ],
    },
    {
      id: 'vuoto',
      name: 'Senza destinazioni',
      status: 'archived',
      adults: 1,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      entries: [],
    },
  ];
}

/** A document with several trips, grouped by month, with a filter line. */
export function sampleExportDocument(): ExportDocument {
  return buildExportDocument(
    {
      scope: 'trips',
      trips: sampleTrips(),
      filters: { query: 'città', status: 'all' },
      grouping: 'month',
      sort: 'date',
    },
    { now: new Date('2026-12-09T11:39:00Z'), timeZone: 'Europe/Rome' },
  )!;
}

/** Every text of a value, recursively (strings in objects and arrays). */
export function allStrings(value: unknown, into: string[] = []): string[] {
  if (typeof value === 'string') {
    into.push(value);
  } else if (Array.isArray(value)) {
    value.forEach((item) => allStrings(item, into));
  } else if (value && typeof value === 'object') {
    Object.values(value).forEach((item) => allStrings(item, into));
  }
  return into;
}
