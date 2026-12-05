import { DOCUMENT, ErrorHandler, inject, Injectable } from '@angular/core';
import { TRIP_LABELS } from '../../shared/labels.constants';
import { AuthService } from '../auth/auth.service';
import type { Trip } from '../models/trip.model';
import { UserFacingError } from '../models/user-facing-error.model';
import {
  firestoreDocumentSize,
  TRIP_DOCUMENT_MAX_BYTES,
  tripDocumentPath,
  tripFromFirestore,
  tripToFirestore,
} from './firestore-trip-mapping.util';
import { TRIP_DOCUMENT_STORE } from './trip-document-store.token';
import type { TripDocumentStore } from './trip-document-store.model';
import type { TripRepository } from './trip.repository';

/**
 * How long a write waits for the server's confirmation. Online, a confirmation (or a
 * rejection such as permission-denied) normally arrives well within it and reaches the
 * caller; past it the write is treated as queued (see FirestoreTripRepository.settle).
 */
export const WRITE_CONFIRMATION_TIMEOUT_MS = 2000;

/**
 * TripRepository on Cloud Firestore: one document per trip at users/{uid}/trips/{tripId},
 * destinations embedded, dates as ISO strings. Single user, last write wins per trip.
 *
 * Works offline through Firestore's persistent local cache: reads come from the cache and
 * writes are queued and synced when the connection returns.
 */
@Injectable()
export class FirestoreTripRepository implements TripRepository {
  private readonly auth = inject(AuthService);
  private readonly loadStore = inject(TRIP_DOCUMENT_STORE);
  private readonly errorHandler = inject(ErrorHandler);
  private readonly navigator = inject(DOCUMENT).defaultView?.navigator;

  async getAll(): Promise<Trip[]> {
    const { store, uid } = await this.session();
    const documents = await store.getAll(uid);
    return documents.map(({ id, data }) => tripFromFirestore(id, data));
  }

  async getById(id: string): Promise<Trip | undefined> {
    const { store, uid } = await this.session();
    const data = await store.get(uid, id);
    return data && tripFromFirestore(id, data);
  }

  /** Rejects with a UserFacingError when the trip is too large for one document. */
  async save(trip: Trip): Promise<void> {
    const { store, uid } = await this.session();
    const data = tripToFirestore(trip);
    if (firestoreDocumentSize(tripDocumentPath(uid, trip.id), data) > TRIP_DOCUMENT_MAX_BYTES) {
      throw new UserFacingError(TRIP_LABELS.tooLarge);
    }
    await this.settle(store.set(uid, trip.id, data));
  }

  async delete(id: string): Promise<void> {
    const { store, uid } = await this.session();
    await this.settle(store.delete(uid, id));
  }

  private async session(): Promise<{ store: TripDocumentStore; uid: string }> {
    const uid = this.auth.uid();
    if (!uid) {
      throw new Error('Trips are only available to a signed-in user');
    }
    return { store: await this.loadStore(), uid };
  }

  /**
   * Firestore applies a write to the local cache at once, but its promise resolves only
   * when the server confirms it, which never happens offline. Waiting for it would hang
   * the UI, so: offline, carry on at once; online, wait for the confirmation for at most
   * WRITE_CONFIRMATION_TIMEOUT_MS, so that a rejection still reaches the caller. A
   * rejection after that (e.g. a queued write refused when it is finally sent) is
   * reported to the ErrorHandler; Firestore then reverts the cached change, and the next
   * reload shows the server's state.
   */
  private async settle(write: Promise<void>): Promise<void> {
    const reportLateFailure = () => write.catch((e: unknown) => this.errorHandler.handleError(e));
    if (this.navigator?.onLine === false) {
      reportLateFailure();
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<'timeout'>((resolve) => {
      timer = setTimeout(() => resolve('timeout'), WRITE_CONFIRMATION_TIMEOUT_MS);
    });
    try {
      if ((await Promise.race([write, timeout])) === 'timeout') {
        reportLateFailure();
      }
    } finally {
      clearTimeout(timer);
    }
  }
}
