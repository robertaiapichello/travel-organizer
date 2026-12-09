import { TEST_AIRPORTS } from '../airports/test-airports.fixture';
import type { Airport } from './airport.model';
import type { FlightLeg, TripEntry, TripEntryDraft } from './trip.model';

/** A direct leg, for tests. */
export function testLeg(departureTime: string, arrivalTime: string): FlightLeg {
  return { direct: true, departureTime, arrivalTime, stopovers: [] };
}

/** A valid round-trip entry draft BRI <-> PRG, for tests. */
export function testEntryDraft(overrides: Partial<TripEntryDraft> = {}): TripEntryDraft {
  return {
    origin: TEST_AIRPORTS.BRI,
    destination: TEST_AIRPORTS.PRG,
    departureDate: '2026-05-10',
    returnDate: '2026-05-17',
    outbound: testLeg('07:00', '08:40'),
    inbound: testLeg('09:30', '11:10'),
    totalPrice: 300,
    baggage: 'carry-on',
    ...overrides,
  };
}

/**
 * An entry origin -> destination departing on `departureDate`: one-way, or a round trip
 * returning a week later when `roundTrip` is set. For sorting and route group tests.
 */
export function testRouteEntry(
  id: string,
  origin: Airport,
  destination: Airport,
  departureDate: string,
  totalPrice: number,
  roundTrip = false,
): TripEntry {
  const returnDate = roundTrip ? plusDays(departureDate, 7) : undefined;
  return {
    ...testEntryDraft({
      origin,
      destination,
      departureDate,
      returnDate,
      inbound: roundTrip ? testLeg('09:30', '11:10') : undefined,
      totalPrice,
    }),
    id,
  };
}

function plusDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
