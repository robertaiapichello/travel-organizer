import { TEST_AIRPORTS } from '../airports/test-airports.fixture';
import type { FlightLeg, TripEntryDraft } from './trip.model';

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
