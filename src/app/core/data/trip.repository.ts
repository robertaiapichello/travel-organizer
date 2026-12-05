import { InjectionToken } from '@angular/core';
import type { Trip } from '../models/trip.model';

/**
 * Persistence port for trips. FirestoreTripRepository in the app (see
 * provideFirestoreTripRepository), InMemoryTripRepository in tests: swapped by changing
 * only the provider bound to TRIP_REPOSITORY.
 */
export interface TripRepository {
  getAll(): Promise<Trip[]>;
  getById(id: string): Promise<Trip | undefined>;
  /** Inserts or replaces the whole trip (entries are embedded). */
  save(trip: Trip): Promise<void>;
  delete(id: string): Promise<void>;
}

export const TRIP_REPOSITORY = new InjectionToken<TripRepository>('TripRepository');
