import {
  daysBetween,
  instantOf,
  localDateOf,
  minutesBetween,
  nextOccurrence,
} from '../utils/zoned-time';
import type { Airport } from './airport.model';
import type { FlightLeg } from './trip.model';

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
