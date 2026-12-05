import { inject, type Provider } from '@angular/core';
import { FIREBASE_APP } from '../firebase/firebase-app.token';
import { FirestoreTripRepository } from './firestore-trip.repository';
import { TRIP_DOCUMENT_STORE } from './trip-document-store.token';
import type { TripDocumentStore } from './trip-document-store.model';
import { TRIP_REPOSITORY } from './trip.repository';

/**
 * Stores the trips in Cloud Firestore. The Firestore SDK is loaded with a dynamic
 * import the first time the trips are needed, which is after login (every trip route
 * is guarded), so it is not part of the initial bundle.
 */
export function provideFirestoreTripRepository(): Provider[] {
  return [
    {
      provide: TRIP_DOCUMENT_STORE,
      useFactory: () => {
        const app = inject(FIREBASE_APP);
        let store: Promise<TripDocumentStore> | undefined;
        return () =>
          (store ??= import('./firestore-trip-document-store.util')
            .then((m) => m.createFirestoreTripDocumentStore(app))
            .catch((e: unknown) => {
              // E.g. the chunk could not be fetched offline: try again next time.
              store = undefined;
              throw e;
            }));
      },
    },
    { provide: TRIP_REPOSITORY, useClass: FirestoreTripRepository },
  ];
}
