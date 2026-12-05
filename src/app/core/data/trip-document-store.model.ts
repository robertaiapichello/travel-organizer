import type { TripDocumentData } from './firestore-trip-mapping.util';

export interface StoredTripDocument {
  id: string;
  data: TripDocumentData;
}

/**
 * Raw document access to users/{uid}/trips, the only part of FirestoreTripRepository
 * that talks to the Firestore SDK (firestore-trip-document-store.util.ts). Tests use an
 * in-memory fake instead, so the mapping, size guard and write handling are tested
 * without Firebase.
 */
export interface TripDocumentStore {
  getAll(uid: string): Promise<StoredTripDocument[]>;
  get(uid: string, id: string): Promise<TripDocumentData | undefined>;
  /**
   * Replaces the whole document. Like Firestore's setDoc, the promise resolves when the
   * server has confirmed the write: while offline it stays pending (the write is already
   * in the local cache and is sent when the connection returns).
   */
  set(uid: string, id: string, data: TripDocumentData): Promise<void>;
  /** Same server confirmation as set(). */
  delete(uid: string, id: string): Promise<void>;
}
