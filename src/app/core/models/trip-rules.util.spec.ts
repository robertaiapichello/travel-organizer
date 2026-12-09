import { ROUTE_TEST_AIRPORTS, TEST_AIRPORTS } from '../airports/test-airports.fixture';
import { readStoredChoice, STORAGE_PREFIX, writeStoredChoice } from '../utils/stored-choice.util';
import type { Airport } from './airport.model';
import { testEntryDraft, testLeg, testRouteEntry } from './test-entries.fixture';
import type { FlightLeg, TripEntry } from './trip.model';
import {
  arrivalDayOffset,
  countDestinations,
  countStopovers,
  DEFAULT_PRICE_ENTRY_MODE,
  enteredPriceFromTotal,
  equivalentPrice,
  initialPriceEntry,
  PRICE_ENTRY_MODE_KEY,
  PRICE_MODES,
  priceModeChanged,
  priceTyped,
  shownPrice,
  totalFromEnteredPrice,
  formatDuration,
  isFullyDirect,
  isInboundAfterOutbound,
  isValidAdults,
  isValidDateRange,
  legRoutes,
  legTotalDuration,
  pricePerAdult,
  resolveLeg,
  roundToCents,
  stopoverDuration,
} from './trip-rules.util';

describe('pricePerAdult', () => {
  it('returns the total unchanged when adults = 1', () => {
    expect(pricePerAdult(123.45, 1)).toBe(123.45);
    expect(pricePerAdult(0, 1)).toBe(0);
  });

  it('divides the total by the number of adults', () => {
    expect(pricePerAdult(300, 2)).toBe(150);
    expect(pricePerAdult(99.9, 3)).toBe(33.3);
  });

  it('rounds to 2 decimals', () => {
    expect(pricePerAdult(100, 3)).toBe(33.33);
    expect(pricePerAdult(200, 3)).toBe(66.67);
    expect(pricePerAdult(10, 6)).toBe(1.67);
  });

  it('rounds half up despite floating point representation', () => {
    // 10.01 / 2 = 5.005, which is 5.00499999... in binary floating point.
    expect(pricePerAdult(10.01, 2)).toBe(5.01);
    expect(pricePerAdult(1.005, 1)).toBe(1.01);
  });

  it('rejects invalid adults', () => {
    expect(() => pricePerAdult(100, 0)).toThrow(RangeError);
    expect(() => pricePerAdult(100, -1)).toThrow(RangeError);
    expect(() => pricePerAdult(100, 1.5)).toThrow(RangeError);
    expect(() => pricePerAdult(100, Number.NaN)).toThrow(RangeError);
  });
});

describe('price entry (total or per adult)', () => {
  it('turns a price per adult into the total, rounded to the cent', () => {
    expect(totalFromEnteredPrice(33.33, 'per-adult', 3)).toBe(99.99);
    expect(totalFromEnteredPrice(33.333, 'per-adult', 3)).toBe(100);
    expect(totalFromEnteredPrice(0.1, 'per-adult', 3)).toBe(0.3);
    expect(totalFromEnteredPrice(150, 'total', 3)).toBe(150);
    expect(totalFromEnteredPrice(10.005, 'total', 3)).toBe(10.01);
  });

  it('turns a total into the price per adult (pricePerAdult rounding)', () => {
    expect(enteredPriceFromTotal(99.99, 'per-adult', 3)).toBe(33.33);
    expect(enteredPriceFromTotal(100, 'per-adult', 3)).toBe(33.33);
    expect(enteredPriceFromTotal(100, 'total', 3)).toBe(100);
  });

  it('is the identity with a single adult', () => {
    expect(totalFromEnteredPrice(123.45, 'per-adult', 1)).toBe(123.45);
    expect(enteredPriceFromTotal(123.45, 'per-adult', 1)).toBe(123.45);
    const state = priceTyped(initialPriceEntry(null, 'per-adult'), 80, 1);
    expect(state.total).toBe(80);
    expect(equivalentPrice(state, 1)).toEqual({ mode: 'total', amount: 80 });
  });

  it('rejects an invalid number of adults', () => {
    expect(() => totalFromEnteredPrice(10, 'per-adult', 0)).toThrow(RangeError);
  });

  it('saves the typed price per adult times the adults', () => {
    const typed = priceTyped(initialPriceEntry(undefined, 'per-adult'), 33.33, 3);
    expect(typed).toEqual({ mode: 'per-adult', total: 99.99 });
    expect(shownPrice(typed, 3)).toBe(33.33);
    expect(equivalentPrice(typed, 3)).toEqual({ mode: 'total', amount: 99.99 });
  });

  it('shows the price per adult while typing the total', () => {
    const typed = priceTyped(initialPriceEntry(undefined, 'total'), 100, 3);
    expect(typed.total).toBe(100);
    expect(equivalentPrice(typed, 3)).toEqual({ mode: 'per-adult', amount: 33.33 });
  });

  it('an emptied field has no total and no equivalent', () => {
    const emptied = priceTyped(initialPriceEntry(100, 'total'), null, 3);
    expect(emptied.total).toBeNull();
    expect(shownPrice(emptied, 3)).toBeNull();
    expect(equivalentPrice(emptied, 3)).toBeNull();
    expect(priceTyped(emptied, Number.NaN, 3).total).toBeNull();
  });

  it('editing without touching the price keeps the stored total exactly', () => {
    // 100 / 3 shows 33.33; 33.33 x 3 would be 99.99: the stored 100 must survive.
    let state = initialPriceEntry(100, 'per-adult');
    expect(shownPrice(state, 3)).toBe(33.33);
    state = priceModeChanged(state, 'total');
    expect(shownPrice(state, 3)).toBe(100);
    state = priceModeChanged(state, 'per-adult');
    expect(state.total).toBe(100);
  });

  it('changing the mode then typing recomputes the total in the new mode', () => {
    let state = priceModeChanged(initialPriceEntry(100, 'total'), 'per-adult');
    expect(state.total).toBe(100);
    state = priceTyped(state, 40, 3);
    expect(state.total).toBe(120);
  });

  describe('stored mode', () => {
    beforeEach(() => localStorage.clear());

    it('defaults to the total', () => {
      expect(DEFAULT_PRICE_ENTRY_MODE).toBe('total');
      expect(readStoredChoice(PRICE_ENTRY_MODE_KEY, PRICE_MODES, DEFAULT_PRICE_ENTRY_MODE)).toBe(
        'total',
      );
    });

    it('remembers the last chosen mode', () => {
      writeStoredChoice(PRICE_ENTRY_MODE_KEY, 'per-adult');
      expect(readStoredChoice(PRICE_ENTRY_MODE_KEY, PRICE_MODES, DEFAULT_PRICE_ENTRY_MODE)).toBe(
        'per-adult',
      );
    });

    it('falls back to the total for an invalid stored value', () => {
      localStorage.setItem(STORAGE_PREFIX + PRICE_ENTRY_MODE_KEY, 'per-child');
      expect(readStoredChoice(PRICE_ENTRY_MODE_KEY, PRICE_MODES, DEFAULT_PRICE_ENTRY_MODE)).toBe(
        'total',
      );
    });
  });
});

describe('roundToCents', () => {
  it('rounds to the nearest cent', () => {
    expect(roundToCents(1.234)).toBe(1.23);
    expect(roundToCents(1.235)).toBe(1.24);
    expect(roundToCents(0.1 + 0.2)).toBe(0.3);
  });
});

describe('isValidAdults', () => {
  it('accepts integers >= 1 only', () => {
    expect(isValidAdults(1)).toBe(true);
    expect(isValidAdults(8)).toBe(true);
    expect(isValidAdults(0)).toBe(false);
    expect(isValidAdults(2.5)).toBe(false);
  });
});

describe('isValidDateRange', () => {
  it('accepts a missing return date', () => {
    expect(isValidDateRange('2026-05-10')).toBe(true);
  });

  it('accepts a return on or after departure', () => {
    expect(isValidDateRange('2026-05-10', '2026-05-10')).toBe(true);
    expect(isValidDateRange('2026-05-10', '2026-06-01')).toBe(true);
  });

  it('rejects a return before departure', () => {
    expect(isValidDateRange('2026-05-10', '2026-05-09')).toBe(false);
  });
});

const { BRI, FCO, PRG, JFK, DXB, BKK } = TEST_AIRPORTS;
const utc = (iso: string) => Date.parse(iso);

function leg(
  departureTime: string,
  arrivalTime: string,
  stopovers: FlightLeg['stopovers'] = [],
): FlightLeg {
  return { direct: stopovers.length === 0, departureTime, arrivalTime, stopovers };
}

const route = (date: string, from: Airport, to: Airport) => ({ date, from, to });

describe('resolveLeg and durations', () => {
  it('same-zone flight', () => {
    const resolved = resolveLeg(leg('07:00', '08:05'), route('2026-05-10', BRI, FCO));

    expect(resolved.departure).toBe(utc('2026-05-10T05:00:00Z'));
    expect(resolved.arrival).toBe(utc('2026-05-10T06:05:00Z'));
    expect(legTotalDuration(resolved)).toBe(65);
    expect(arrivalDayOffset(resolved)).toBe(0);
  });

  it('overnight flight arriving the next day (+1)', () => {
    const resolved = resolveLeg(leg('23:30', '00:35'), route('2026-05-10', FCO, BRI));

    expect(legTotalDuration(resolved)).toBe(65);
    expect(arrivalDayOffset(resolved)).toBe(1);
  });

  it('flight between different zones (BRI -> JFK)', () => {
    // 10:00 in Bari (UTC+2) -> 14:30 in New York (UTC-4): 10h 30min in the air.
    const resolved = resolveLeg(leg('10:00', '14:30'), route('2026-05-10', BRI, JFK));

    expect(resolved.departure).toBe(utc('2026-05-10T08:00:00Z'));
    expect(resolved.arrival).toBe(utc('2026-05-10T18:30:00Z'));
    expect(legTotalDuration(resolved)).toBe(630);
    expect(arrivalDayOffset(resolved)).toBe(0);
  });

  it('stopover that crosses midnight, layover included in the total', () => {
    // BRI 14:00 (UTC+2) -> DXB 21:40 (UTC+4) ... DXB 02:30 -> BKK 11:45 (UTC+7).
    const resolved = resolveLeg(
      leg('14:00', '11:45', [{ airport: DXB, arrivalTime: '21:40', departureTime: '02:30' }]),
      route('2026-05-10', BRI, BKK),
    );

    expect(resolved.stopovers[0].arrival).toBe(utc('2026-05-10T17:40:00Z'));
    expect(resolved.stopovers[0].departure).toBe(utc('2026-05-10T22:30:00Z'));
    expect(stopoverDuration(resolved.stopovers[0])).toBe(290); // 4h 50min
    expect(resolved.arrival).toBe(utc('2026-05-11T04:45:00Z'));
    expect(legTotalDuration(resolved)).toBe(1005); // 16h 45min
    expect(arrivalDayOffset(resolved)).toBe(1);
  });

  it('several stopovers in different zones', () => {
    // BRI 06:00 (04:00Z) -> FCO 07:05 / 09:00 -> PRG 11:00 / 16:00 -> DXB 18:40 (14:40Z).
    const resolved = resolveLeg(
      leg('06:00', '18:40', [
        { airport: FCO, arrivalTime: '07:05', departureTime: '09:00' },
        { airport: PRG, arrivalTime: '11:00', departureTime: '16:00' },
      ]),
      route('2026-05-10', BRI, DXB),
    );

    expect(resolved.stopovers.map(stopoverDuration)).toEqual([115, 300]);
    expect(legTotalDuration(resolved)).toBe(640);
  });

  it('DST transition day: spring forward shortens the clock difference', () => {
    // Europe/Rome, 2026-03-29: 01:30 CET -> 03:30 CEST is only one hour.
    const resolved = resolveLeg(leg('01:30', '03:30'), route('2026-03-29', FCO, BRI));
    expect(legTotalDuration(resolved)).toBe(60);
    expect(arrivalDayOffset(resolved)).toBe(0);
  });

  it('DST transition day: fall back, arrival at a repeated time takes its first occurrence', () => {
    // Europe/Rome, 2026-10-25: 01:30 CEST (23:30Z) -> 02:15 CEST (00:15Z).
    const resolved = resolveLeg(leg('01:30', '02:15'), route('2026-10-25', FCO, BRI));
    expect(legTotalDuration(resolved)).toBe(45);
  });

  it('inbound leg in a different zone from the outbound', () => {
    const entry = {
      origin: BRI,
      destination: JFK,
      departureDate: '2026-05-10',
      returnDate: '2026-05-17',
    };
    const routes = legRoutes(entry);
    expect(routes.inbound).toEqual(route('2026-05-17', JFK, BRI));

    // 17:00 in New York (21:00Z) -> 08:30 next day in Bari (06:30Z).
    const inbound = resolveLeg(leg('17:00', '08:30'), routes.inbound!);
    expect(inbound.departure).toBe(utc('2026-05-17T21:00:00Z'));
    expect(legTotalDuration(inbound)).toBe(570);
    expect(arrivalDayOffset(inbound)).toBe(1);
  });

  it('negative day offset when crossing the date line westwards', () => {
    const tokyo: Airport = { ...BRI, iata: 'HND', tz: 'Asia/Tokyo' };
    const honolulu: Airport = { ...BRI, iata: 'HNL', tz: 'Pacific/Honolulu' };
    // 01:00 on 10 May in Tokyo (16:00Z on 9 May) -> 13:00 in Honolulu (23:00Z), still 9 May there.
    const resolved = resolveLeg(leg('01:00', '13:00'), route('2026-05-10', tokyo, honolulu));
    expect(legTotalDuration(resolved)).toBe(420);
    expect(arrivalDayOffset(resolved)).toBe(-1);
  });

  it('rejects invalid times', () => {
    expect(() => resolveLeg(leg('7:00', '08:00'), route('2026-05-10', BRI, FCO))).toThrow(
      RangeError,
    );
  });
});

describe('legRoutes', () => {
  it('has no inbound route for a one-way entry', () => {
    expect(legRoutes({ origin: BRI, destination: PRG, departureDate: '2026-05-10' })).toEqual({
      outbound: route('2026-05-10', BRI, PRG),
    });
  });
});

describe('isInboundAfterOutbound (cross-leg rule)', () => {
  const routes = legRoutes({
    origin: BRI,
    destination: FCO,
    departureDate: '2026-05-10',
    returnDate: '2026-05-10',
  });
  const outbound = resolveLeg(leg('07:00', '08:05'), routes.outbound);

  it('with both legs on the same date, requires the return to depart after the arrival', () => {
    const before = resolveLeg(leg('08:00', '09:05'), routes.inbound!);
    const same = resolveLeg(leg('08:05', '09:10'), routes.inbound!);
    const after = resolveLeg(leg('19:00', '20:05'), routes.inbound!);

    expect(isInboundAfterOutbound(outbound, before)).toBe(false);
    expect(isInboundAfterOutbound(outbound, same)).toBe(false);
    expect(isInboundAfterOutbound(outbound, after)).toBe(true);
  });

  it('accounts for an overnight outbound arriving the next day', () => {
    const overnight = resolveLeg(leg('23:30', '00:35'), routes.outbound);
    const sameDayReturn = resolveLeg(leg('23:00', '23:59'), routes.inbound!);
    expect(isInboundAfterOutbound(overnight, sameDayReturn)).toBe(false);
  });
});

describe('isFullyDirect', () => {
  const direct = leg('07:00', '08:05');
  const withStops: FlightLeg = { ...direct, direct: false };

  it('is true when every existing leg is direct', () => {
    expect(isFullyDirect({ outbound: direct })).toBe(true);
    expect(isFullyDirect({ outbound: direct, inbound: direct })).toBe(true);
  });

  it('is false when any leg has (possibly unknown) stops', () => {
    expect(isFullyDirect({ outbound: withStops })).toBe(false);
    expect(isFullyDirect({ outbound: direct, inbound: withStops })).toBe(false);
    expect(isFullyDirect({ outbound: withStops, inbound: direct })).toBe(false);
  });
});

describe('formatDuration', () => {
  it('formats hours and minutes', () => {
    expect(formatDuration(135)).toBe('2h 15min');
    expect(formatDuration(45)).toBe('45min');
    expect(formatDuration(180)).toBe('3h');
    expect(formatDuration(0)).toBe('0min');
    expect(formatDuration(1005)).toBe('16h 45min');
  });
});

describe('countStopovers', () => {
  const stop = (airport: Airport) => ({ airport, arrivalTime: '10:00', departureTime: '11:00' });
  const withStops = (...airports: Airport[]): FlightLeg => ({
    direct: false,
    departureTime: '07:00',
    arrivalTime: '15:00',
    stopovers: airports.map(stop),
  });
  let nextId = 0;
  const entry = (overrides: Partial<TripEntry> = {}): TripEntry => ({
    ...testEntryDraft(),
    id: `e${++nextId}`,
    ...overrides,
  });
  const oneWay = (outbound: FlightLeg) =>
    entry({ returnDate: undefined, inbound: undefined, outbound });

  it('is 0 for a trip without destinations', () => {
    expect(countStopovers({ entries: [] })).toBe(0);
  });

  it('is 0 for direct legs, one-way or round trip', () => {
    expect(countStopovers({ entries: [oneWay(testLeg('07:00', '08:40')), entry()] })).toBe(0);
  });

  it('counts the stopovers of a one-way destination', () => {
    expect(
      countStopovers({ entries: [oneWay(withStops(TEST_AIRPORTS.ZRH, TEST_AIRPORTS.FCO))] }),
    ).toBe(2);
  });

  it('counts outbound and inbound stopovers of a round trip', () => {
    const roundTrip = entry({
      outbound: withStops(TEST_AIRPORTS.ZRH),
      inbound: withStops(TEST_AIRPORTS.FCO, TEST_AIRPORTS.ZRH),
    });
    expect(countStopovers({ entries: [roundTrip] })).toBe(3);
  });

  it('counts 0 for a non-direct leg with no stopovers listed', () => {
    const unknownStops = entry({ outbound: withStops(), inbound: withStops() });
    expect(countStopovers({ entries: [unknownStops] })).toBe(0);
  });

  it('adds up every destination of the trip', () => {
    const entries = [
      oneWay(withStops(TEST_AIRPORTS.ZRH)),
      entry({ inbound: withStops(TEST_AIRPORTS.FCO) }),
      entry({ outbound: withStops() }),
      entry(),
    ];
    expect(countStopovers({ entries })).toBe(2);
  });
});

describe('countDestinations', () => {
  const { BRI } = TEST_AIRPORTS;
  const { SOF, OTP } = ROUTE_TEST_AIRPORTS;

  it('counts distinct origin -> destination pairs (2 Bari-Sofia + 3 Bari-Bucarest = 2)', () => {
    const entries = [
      testRouteEntry('s1', BRI, SOF, '2026-12-01', 100),
      testRouteEntry('s2', BRI, SOF, '2026-12-09', 100, true),
      testRouteEntry('o1', BRI, OTP, '2026-12-02', 100),
      testRouteEntry('o2', BRI, OTP, '2027-01-03', 100),
      testRouteEntry('o3', BRI, OTP, '2027-03-04', 100, true),
    ];
    expect(countDestinations(entries)).toBe(2);
  });

  it('counts one destination for the same route in December and January', () => {
    expect(
      countDestinations([
        testRouteEntry('dec', BRI, OTP, '2026-12-20', 100),
        testRouteEntry('jan', BRI, OTP, '2027-01-10', 100),
      ]),
    ).toBe(1);
  });

  it('tells the two directions apart, and counts 0 for no entries', () => {
    expect(
      countDestinations([
        testRouteEntry('out', BRI, OTP, '2026-12-20', 100),
        testRouteEntry('back', OTP, BRI, '2026-12-27', 100),
      ]),
    ).toBe(2);
    expect(countDestinations([])).toBe(0);
  });
});
