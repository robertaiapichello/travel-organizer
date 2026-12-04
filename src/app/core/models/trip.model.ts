export type TripStatus = 'to-organize' | 'organized' | 'archived';

export type BaggageOption = 'none' | 'carry-on' | 'checked' | 'both';

export const TRIP_STATUSES: readonly TripStatus[] = ['to-organize', 'organized', 'archived'];

export const BAGGAGE_OPTIONS: readonly BaggageOption[] = ['none', 'carry-on', 'checked', 'both'];

export interface TripEntry {
  id: string;
  origin: string;
  destination: string;
  /** ISO date, yyyy-MM-dd. */
  departureDate: string;
  /** ISO date, yyyy-MM-dd. Optional, must be >= departureDate. */
  returnDate?: string;
  /** TOTAL price for all the trip's adults, in EUR. Never stored per adult. */
  totalPrice: number;
  direct: boolean;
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
