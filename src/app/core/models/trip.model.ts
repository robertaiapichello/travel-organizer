import type { Airport } from './airport.model';

export type TripStatus = 'to-organize' | 'organized' | 'archived';

export type BaggageOption = 'none' | 'carry-on' | 'checked' | 'both';

export const TRIP_STATUSES: readonly TripStatus[] = ['to-organize', 'organized', 'archived'];

export const BAGGAGE_OPTIONS: readonly BaggageOption[] = ['none', 'carry-on', 'checked', 'both'];

/**
 * A stop between two flights of a leg. Times are "HH:mm", local time at the stopover
 * airport; each is the first occurrence after the previous time of the leg.
 */
export interface Stopover {
  airport: Airport;
  arrivalTime: string;
  departureTime: string;
}

/**
 * One direction of a destination's journey. The outbound leg flies origin ->
 * destination on the entry's departureDate, the inbound leg destination -> origin on
 * its returnDate.
 *
 * Times are "HH:mm", local time at the respective airport: departureTime at the
 * leg's departure airport, arrivalTime at its arrival airport. Each time is the first
 * occurrence of that wall-clock time strictly after the previous time of the leg
 * (see resolveLeg in trip-rules.util), which covers overnight flights and time-zone
 * changes without extra dates. Known limitation: a single flight segment or layover
 * longer than 24 h cannot be expressed.
 */
export interface FlightLeg {
  /** When true, `stopovers` is always empty. False with no stopovers means "stops unknown". */
  direct: boolean;
  departureTime: string;
  arrivalTime: string;
  stopovers: Stopover[];
}

export interface TripEntry {
  id: string;
  origin: Airport;
  destination: Airport;
  /** ISO date, yyyy-MM-dd: date of the outbound leg. */
  departureDate: string;
  /** ISO date, yyyy-MM-dd: date of the inbound leg. Optional, must be >= departureDate. */
  returnDate?: string;
  /** Flies origin -> destination on departureDate. */
  outbound: FlightLeg;
  /**
   * Flies destination -> origin on returnDate. Present if and only if returnDate is set;
   * it must depart strictly after the outbound leg arrives.
   */
  inbound?: FlightLeg;
  /** TOTAL price for all the trip's adults, in EUR. Never stored per adult. */
  totalPrice: number;
  baggage: BaggageOption;
  notes?: string;
  link?: string;
}

export interface Trip {
  id: string;
  name: string;
  status: TripStatus;
  /** Integer >= 1, shared by all entries of the trip. */
  adults: number;
  notes?: string;
  entries: TripEntry[];
  /** ISO timestamp. */
  createdAt: string;
  /** ISO timestamp. */
  updatedAt: string;
}

/** Fields the user edits on a trip; id, entries and timestamps are managed by the store. */
export type TripDraft = Pick<Trip, 'name' | 'status' | 'adults' | 'notes'>;

/** Fields the user edits on an entry; the id is managed by the store. */
export type TripEntryDraft = Omit<TripEntry, 'id'>;
