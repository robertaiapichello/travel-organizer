import { InjectionToken } from '@angular/core';
import type { TripDocumentStore } from './trip-document-store.model';

/**
 * Loads the TripDocumentStore on first call (the Firestore SDK is a lazy chunk, fetched
 * only once a signed-in user needs the trips) and returns the same store afterwards.
 * No default factory: provideFirestoreTripRepository() binds the real one.
 */
export const TRIP_DOCUMENT_STORE = new InjectionToken<() => Promise<TripDocumentStore>>(
  'TRIP_DOCUMENT_STORE',
);
