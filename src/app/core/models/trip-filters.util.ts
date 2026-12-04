import { queryWords } from './entry-filters.util';
import { normalize } from '../airports/airport-search.util';
import type { Trip, TripStatus } from './trip.model';

/** Status filter of the trip list: one status, the not-archived ones, or every trip. */
export type TripStatusFilter = 'active' | TripStatus | 'all';

export const TRIP_STATUS_FILTERS: readonly TripStatusFilter[] = [
  'active',
  'to-organize',
  'organized',
  'archived',
  'all',
];

/** Archived trips are hidden by default. */
export const DEFAULT_TRIP_STATUS_FILTER: TripStatusFilter = 'active';

export function matchesStatusFilter(trip: Trip, filter: TripStatusFilter): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'active':
      return trip.status !== 'archived';
    default:
      return trip.status === filter;
  }
}

/**
 * Case- and accent-insensitive search on the trip's name and notes: keeps the trips
 * where ANY word of the query occurs (as for destinations). A blank query keeps all.
 */
export function searchTrips(trips: readonly Trip[], query: string): Trip[] {
  const words = queryWords(query);
  if (!words.length) {
    return [...trips];
  }
  return trips.filter((trip) => {
    const texts = [trip.name, trip.notes ?? ''].map(normalize);
    return words.some((word) => texts.some((text) => text.includes(word)));
  });
}

/** Status filter AND search, keeping the input order. */
export function filterTrips(
  trips: readonly Trip[],
  status: TripStatusFilter,
  query: string,
): Trip[] {
  return searchTrips(
    trips.filter((trip) => matchesStatusFilter(trip, status)),
    query,
  );
}
