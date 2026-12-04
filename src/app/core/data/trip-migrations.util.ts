import type { Trip, TripEntry } from '../models/trip.model';

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isAirport(value: unknown): boolean {
  return isObject(value) && typeof value['iata'] === 'string' && typeof value['tz'] === 'string';
}

function isFlightLeg(value: unknown): boolean {
  return (
    isObject(value) &&
    typeof value['direct'] === 'boolean' &&
    typeof value['departureTime'] === 'string' &&
    typeof value['arrivalTime'] === 'string' &&
    Array.isArray(value['stopovers'])
  );
}

/**
 * True when a stored entry has the schema v2 shape: Airport snapshots for origin and
 * destination and an outbound FlightLeg (v1 entries had plain-text places and an
 * entry-level `direct` flag).
 */
export function isEntryV2(value: unknown): value is TripEntry {
  return (
    isObject(value) &&
    typeof value['id'] === 'string' &&
    isAirport(value['origin']) &&
    isAirport(value['destination']) &&
    isFlightLeg(value['outbound']) &&
    (value['inbound'] === undefined || isFlightLeg(value['inbound']))
  );
}

/**
 * Schema v1 -> v2. There is no real user data yet, so v1 entries are not converted
 * (their free-text places cannot be mapped to airports reliably): entries that do not
 * have the v2 shape are DISCARDED. The trip itself (name, status, adults, notes) is kept.
 */
export function migrateTripToV2(trip: Trip): Trip {
  const entries: unknown[] = Array.isArray(trip.entries) ? trip.entries : [];
  return { ...trip, entries: entries.filter(isEntryV2) };
}
