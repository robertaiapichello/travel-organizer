import {
  daysBetween,
  instantOf,
  isValidTime,
  localDateOf,
  minutesBetween,
  nextOccurrence,
} from '../utils/zoned-time.util';
import type { Airport } from './airport.model';
import type { FlightLeg, Stopover, Trip, TripEntry, TripEntryDraft } from './trip.model';

/** True when `adults` is a valid number of adults for a trip (integer >= 1). */
export function isValidAdults(adults: number): boolean {
  return Number.isInteger(adults) && adults >= 1;
}

/**
 * True when the optional return date is not before the departure date.
 * ISO yyyy-MM-dd strings compare correctly as plain strings.
 */
export function isValidDateRange(departureDate: string, returnDate?: string): boolean {
  return !returnDate || returnDate >= departureDate;
}

/** Rounds a monetary amount to 2 decimals, compensating for binary floating point noise. */
export function roundToCents(value: number): number {
  return Math.round(Number((value * 100).toPrecision(12))) / 100;
}

/**
 * Price per adult derived from an entry total. Always computed, never stored:
 * changing a trip's adults therefore never alters stored totals.
 */
export function pricePerAdult(totalPrice: number, adults: number): number {
  if (!isValidAdults(adults)) {
    throw new RangeError(`adults must be an integer >= 1, got ${adults}`);
  }
  return roundToCents(totalPrice / adults);
}

/** How a price is shown or typed: the entry total, or the share of one adult. */
export type PriceMode = 'total' | 'per-adult';

/** Accepted stored price entry modes (anything else falls back to the default). */
export const PRICE_MODES: readonly PriceMode[] = ['total', 'per-adult'];

export const DEFAULT_PRICE_ENTRY_MODE: PriceMode = 'total';

/** localStorage key (see storedChoice) of the last price entry mode of the destination form. */
export const PRICE_ENTRY_MODE_KEY = 'entry-form.price-mode';

/**
 * The entry total for a price typed in `mode`: unchanged for 'total', times `adults`
 * for 'per-adult'; always rounded to the cent (33.33 per adult x 3 = 99.99).
 */
export function totalFromEnteredPrice(entered: number, mode: PriceMode, adults: number): number {
  if (!isValidAdults(adults)) {
    throw new RangeError(`adults must be an integer >= 1, got ${adults}`);
  }
  return roundToCents(mode === 'per-adult' ? entered * adults : entered);
}

/** The value the price field shows for an entry total in `mode` (see pricePerAdult). */
export function enteredPriceFromTotal(total: number, mode: PriceMode, adults: number): number {
  return mode === 'per-adult' ? pricePerAdult(total, adults) : roundToCents(total);
}

/**
 * State of the price field of the destination form. `total` is what gets saved: it
 * changes ONLY when the user types a price, never when the mode changes, so an entry
 * whose price is not edited keeps its stored total exactly (no rounding drift from
 * total -> per adult -> total).
 */
export interface PriceEntry {
  mode: PriceMode;
  /** The entry total (all adults), or null while the field is empty. */
  total: number | null;
}

/** The field's starting state: the stored total (if any), shown in `mode`. */
export function initialPriceEntry(
  storedTotal: number | null | undefined,
  mode: PriceMode,
): PriceEntry {
  return { mode, total: storedTotal ?? null };
}

/** The user typed `entered` (null: emptied or not a number) in the current mode. */
export function priceTyped(state: PriceEntry, entered: number | null, adults: number): PriceEntry {
  return {
    mode: state.mode,
    total:
      entered === null || !Number.isFinite(entered)
        ? null
        : totalFromEnteredPrice(entered, state.mode, adults),
  };
}

/** The user switched mode: the total is kept as is, only the shown value changes. */
export function priceModeChanged(state: PriceEntry, mode: PriceMode): PriceEntry {
  return { mode, total: state.total };
}

/** The value to show in the price field, in the state's mode. */
export function shownPrice(state: PriceEntry, adults: number): number | null {
  return state.total === null ? null : enteredPriceFromTotal(state.total, state.mode, adults);
}

/**
 * The other value, shown live under the field: the total while typing per adult, the
 * price per adult while typing the total. Null while the field is empty.
 */
export function equivalentPrice(
  state: PriceEntry,
  adults: number,
): { mode: PriceMode; amount: number } | null {
  if (state.total === null) {
    return null;
  }
  return state.mode === 'per-adult'
    ? { mode: 'total', amount: state.total }
    : { mode: 'per-adult', amount: pricePerAdult(state.total, adults) };
}

/** Above this a leg's total duration is almost certainly a wrong time (form validation). */
export const MAX_LEG_DURATION_MINUTES = 48 * 60;

/** Where and when a leg flies: from/to airports and the departure date (yyyy-MM-dd). */
export interface LegRoute {
  date: string;
  from: Airport;
  to: Airport;
}

/** The parts of an entry that define its legs. */
export interface EntryLegs {
  origin: Airport;
  destination: Airport;
  departureDate: string;
  returnDate?: string;
  outbound: FlightLeg;
  inbound?: FlightLeg;
}

/** Route of each leg: outbound origin -> destination, inbound the same airports reversed. */
export function legRoutes(entry: Omit<EntryLegs, 'outbound' | 'inbound'>): {
  outbound: LegRoute;
  inbound?: LegRoute;
} {
  const outbound = { date: entry.departureDate, from: entry.origin, to: entry.destination };
  return entry.returnDate
    ? {
        outbound,
        inbound: { date: entry.returnDate, from: entry.destination, to: entry.origin },
      }
    : { outbound };
}

/** A stopover with its times resolved to instants (epoch ms). */
export interface ResolvedStopover {
  airport: Airport;
  arrival: number;
  departure: number;
}

/** A leg with every time resolved to an instant (epoch ms). */
export interface ResolvedLeg {
  route: LegRoute;
  departure: number;
  stopovers: ResolvedStopover[];
  arrival: number;
}

/**
 * Resolves the chain of instants of a leg: departure (on route.date, in the departure
 * airport's zone), then each stopover's arrival and departure, then the final arrival.
 * Each time after the departure is the FIRST occurrence of that wall-clock time, in
 * its airport's zone, strictly after the previous instant.
 *
 * Known limitation: a flight segment or layover longer than 24 h cannot be expressed.
 * Throws a RangeError for an invalid date, time or zone.
 */
export function resolveLeg(leg: FlightLeg, route: LegRoute): ResolvedLeg {
  const departure = instantOf(route.date, leg.departureTime, route.from.tz);
  let previous = departure;
  const stopovers = leg.stopovers.map((stopover) => {
    const arrival = nextOccurrence(previous, stopover.arrivalTime, stopover.airport.tz);
    previous = nextOccurrence(arrival, stopover.departureTime, stopover.airport.tz);
    return { airport: stopover.airport, arrival, departure: previous };
  });
  const arrival = nextOccurrence(previous, leg.arrivalTime, route.to.tz);
  return { route, departure, stopovers, arrival };
}

/** Layover in minutes: departure - arrival. */
export function stopoverDuration(
  stopover: Pick<ResolvedStopover, 'arrival' | 'departure'>,
): number {
  return minutesBetween(stopover.arrival, stopover.departure);
}

/** Total time of a leg in minutes, from departure to final arrival, layovers included. */
export function legTotalDuration(leg: Pick<ResolvedLeg, 'departure' | 'arrival'>): number {
  return minutesBetween(leg.departure, leg.arrival);
}

/**
 * Calendar days between the leg's departure date and its arrival, in the arrival
 * airport's local calendar: 1 for an overnight flight ("+1"), 0 for the same day,
 * negative when crossing the date line westwards.
 */
export function arrivalDayOffset(leg: ResolvedLeg): number {
  return daysBetween(leg.route.date, localDateOf(leg.arrival, leg.route.to.tz));
}

/** "2h 15min", "45min", "3h". */
export function formatDuration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (!hours) {
    return `${rest}min`;
  }
  return rest ? `${hours}h ${rest}min` : `${hours}h`;
}

/**
 * Total number of stopovers of a trip: every listed stopover of every leg (outbound
 * and, when present, inbound) of every destination. A non-direct leg without listed
 * stopovers ("stops unknown") counts as 0.
 */
export function countStopovers(trip: Pick<Trip, 'entries'>): number {
  return trip.entries.reduce(
    (total, entry) =>
      total + entry.outbound.stopovers.length + (entry.inbound?.stopovers.length ?? 0),
    0,
  );
}

/**
 * Distinct destinations among `entries`: the number of different origin -> destination
 * airport pairs, whatever the dates, prices and journey type ("2 destinazioni" for 2
 * Bari-Sofia and 3 Bari-Bucarest entries). Every entry is an option of one of them.
 */
export function countDestinations(
  entries: readonly Pick<TripEntry, 'origin' | 'destination'>[],
): number {
  return new Set(entries.map((entry) => `${entry.origin.iata}>${entry.destination.iata}`)).size;
}

/** True when every existing leg of the entry is direct. */
export function isFullyDirect(entry: Pick<EntryLegs, 'outbound' | 'inbound'>): boolean {
  return [entry.outbound, entry.inbound].every((leg) => !leg || leg.direct);
}

/** Cross-leg rule: the inbound leg must depart strictly after the outbound final arrival. */
export function isInboundAfterOutbound(
  outbound: Pick<ResolvedLeg, 'arrival'>,
  inbound: Pick<ResolvedLeg, 'departure'>,
): boolean {
  return inbound.departure > outbound.arrival;
}

function isValidStopover(stopover: Stopover): boolean {
  return (
    !!stopover.airport?.iata &&
    !!stopover.airport.tz &&
    isValidTime(stopover.arrivalTime) &&
    isValidTime(stopover.departureTime)
  );
}

function isValidLegShape(leg: FlightLeg): boolean {
  return (
    isValidTime(leg.departureTime) &&
    isValidTime(leg.arrivalTime) &&
    Array.isArray(leg.stopovers) &&
    (!leg.direct || leg.stopovers.length === 0) &&
    leg.stopovers.every(isValidStopover)
  );
}

/**
 * Invariants of an entry's airports and legs, or null when they all hold:
 * origin != destination, inbound present iff returnDate, valid times, stopovers only
 * on non-direct legs, and the inbound leg departing after the outbound arrival.
 * (The 48 h plausibility limit is a form check, not an invariant.)
 */
export function entryLegsProblem(entry: TripEntryDraft): string | null {
  if (entry.origin.iata === entry.destination.iata) {
    return 'origin and destination must be different airports';
  }
  if (!!entry.returnDate !== !!entry.inbound) {
    return 'inbound must be present if and only if returnDate is set';
  }
  const legs = [entry.outbound, entry.inbound].filter((leg): leg is FlightLeg => !!leg);
  if (!legs.every(isValidLegShape)) {
    return 'invalid flight leg (times must be HH:mm, stopovers only when not direct)';
  }
  const routes = legRoutes(entry);
  const outbound = resolveLeg(entry.outbound, routes.outbound);
  if (entry.inbound && routes.inbound) {
    const inbound = resolveLeg(entry.inbound, routes.inbound);
    if (!isInboundAfterOutbound(outbound, inbound)) {
      return 'the inbound leg must depart after the outbound leg arrives';
    }
  }
  return null;
}
