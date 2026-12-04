import { Injectable } from '@angular/core';
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Trip } from '../models/trip.model';
import { migrateTripToV2 } from './trip-migrations.util';
import type { TripRepository } from './trip.repository';

const DB_NAME = 'travel-organizer';
/**
 * Schema history:
 * 1. `trips` object store (keyPath id), entries embedded in each trip.
 * 2. Entries with Airport snapshots and outbound/inbound flight legs. Upgrading
 *    from 1 discards entries that do not have the new shape (see migrateTripToV2).
 */
const DB_VERSION = 2;
const TRIPS_STORE = 'trips';

interface TravelOrganizerDb extends DBSchema {
  [TRIPS_STORE]: {
    key: string;
    value: Trip;
  };
}

/** TripRepository backed by the browser's IndexedDB (via the `idb` promise wrapper). */
@Injectable()
export class LocalTripRepository implements TripRepository {
  private dbPromise?: Promise<IDBPDatabase<TravelOrganizerDb>>;

  async getAll(): Promise<Trip[]> {
    return (await this.db()).getAll(TRIPS_STORE);
  }

  async getById(id: string): Promise<Trip | undefined> {
    return (await this.db()).get(TRIPS_STORE, id);
  }

  async save(trip: Trip): Promise<void> {
    await (await this.db()).put(TRIPS_STORE, trip);
  }

  async delete(id: string): Promise<void> {
    await (await this.db()).delete(TRIPS_STORE, id);
  }

  private db(): Promise<IDBPDatabase<TravelOrganizerDb>> {
    this.dbPromise ??= openDB<TravelOrganizerDb>(DB_NAME, DB_VERSION, {
      async upgrade(db, oldVersion, _newVersion, transaction) {
        if (oldVersion < 1) {
          db.createObjectStore(TRIPS_STORE, { keyPath: 'id' });
        }
        if (oldVersion >= 1 && oldVersion < 2) {
          // Explicit v1 -> v2 migration: rewrite every trip without v1-shaped entries.
          let cursor = await transaction.objectStore(TRIPS_STORE).openCursor();
          while (cursor) {
            await cursor.update(migrateTripToV2(cursor.value));
            cursor = await cursor.continue();
          }
        }
      },
    });
    return this.dbPromise;
  }
}
