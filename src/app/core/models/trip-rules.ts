import type { TripEntry } from './trip.model';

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

/** Number of distinct destinations of a trip (case and surrounding whitespace ignored). */
export function countDestinations(entries: readonly Pick<TripEntry, 'destination'>[]): number {
  return new Set(entries.map((e) => e.destination.trim().toLocaleLowerCase('it'))).size;
}
