import {
  filterTrips,
  matchesStatusFilter,
  searchTrips,
  TRIP_STATUS_FILTERS,
  type TripStatusFilter,
} from './trip-filters.util';
import type { Trip, TripStatus } from './trip.model';

function trip(id: string, status: TripStatus, name: string, notes?: string): Trip {
  return {
    id,
    name,
    status,
    adults: 2,
    notes,
    entries: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

const lisbon = trip('lisbon', 'to-organize', 'Lisbona in primavera', 'Pastéis de nata');
const prague = trip('prague', 'organized', 'Praga', 'Con i nonni');
const athens = trip('athens', 'archived', 'Atene 2025');
const ALL = [lisbon, prague, athens];
const ids = (trips: Trip[]) => trips.map((t) => t.id);

describe('matchesStatusFilter', () => {
  it.each<[TripStatusFilter, string[]]>([
    ['active', ['lisbon', 'prague']],
    ['to-organize', ['lisbon']],
    ['organized', ['prague']],
    ['archived', ['athens']],
    ['all', ['lisbon', 'prague', 'athens']],
  ])('"%s" keeps %j', (filter, expected) => {
    expect(ids(ALL.filter((t) => matchesStatusFilter(t, filter)))).toEqual(expected);
  });

  it('covers every filter', () => {
    expect(TRIP_STATUS_FILTERS).toEqual(['active', 'to-organize', 'organized', 'archived', 'all']);
  });
});

describe('searchTrips', () => {
  it('returns everything for a blank query', () => {
    expect(ids(searchTrips(ALL, '  '))).toEqual(ids(ALL));
  });

  it('matches name and notes, ignoring case and accents', () => {
    expect(ids(searchTrips(ALL, 'LISBONA'))).toEqual(['lisbon']);
    expect(ids(searchTrips(ALL, 'pasteis'))).toEqual(['lisbon']);
    expect(ids(searchTrips(ALL, 'nonni'))).toEqual(['prague']);
  });

  it('keeps trips matching ANY word', () => {
    expect(ids(searchTrips(ALL, 'praga atene'))).toEqual(['prague', 'athens']);
    expect(ids(searchTrips(ALL, 'nowhere'))).toEqual([]);
  });
});

describe('filterTrips', () => {
  it('applies status AND search', () => {
    expect(ids(filterTrips(ALL, 'active', 'praga atene'))).toEqual(['prague']);
    expect(ids(filterTrips(ALL, 'all', 'praga atene'))).toEqual(['prague', 'athens']);
    expect(ids(filterTrips(ALL, 'archived', 'lisbona'))).toEqual([]);
  });
});
