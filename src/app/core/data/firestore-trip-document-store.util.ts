import type { FirebaseApp } from 'firebase/app';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromCache,
  getDocs,
  getDocsFromCache,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  setDoc,
} from 'firebase/firestore';
import { tripDocumentPath, tripsCollectionPath } from './firestore-trip-mapping.util';
import type { TripDocumentStore } from './trip-document-store.model';

/**
 * The Firestore implementation of TripDocumentStore. Loaded with a dynamic import (see
 * firestore-trip.config.ts), so the Firestore SDK is not part of the initial bundle.
 * Call it once per app: Firestore can be initialised only once.
 *
 * Offline: the persistent local cache (IndexedDB, shared by all open tabs) keeps the
 * trips and the pending writes; Firestore sends the writes when the connection returns.
 */
export function createFirestoreTripDocumentStore(app: FirebaseApp): TripDocumentStore {
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    // Belt and braces: tripToFirestore already strips undefined values.
    ignoreUndefinedProperties: true,
  });
  const tripRef = (uid: string, id: string) => doc(db, ...tripDocumentPath(uid, id));
  const tripsRef = (uid: string) => collection(db, ...tripsCollectionPath(uid));
  // When the browser knows it is offline, read the cache right away instead of waiting
  // for Firestore to give up on the server.
  const offline = () => globalThis.navigator?.onLine === false;

  return {
    async getAll(uid) {
      const ref = tripsRef(uid);
      const snapshot = offline() ? await getDocsFromCache(ref) : await getDocs(ref);
      return snapshot.docs.map((document) => ({ id: document.id, data: document.data() }));
    },
    async get(uid, id) {
      const ref = tripRef(uid, id);
      if (offline()) {
        // getDocFromCache rejects when the document is not in the cache.
        const cached = await getDocFromCache(ref).catch(() => undefined);
        return cached?.exists() ? cached.data() : undefined;
      }
      const snapshot = await getDoc(ref);
      return snapshot.exists() ? snapshot.data() : undefined;
    },
    set: (uid, id, data) => setDoc(tripRef(uid, id), data),
    delete: (uid, id) => deleteDoc(tripRef(uid, id)),
  };
}
