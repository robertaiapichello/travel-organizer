import { Injectable } from '@angular/core';
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Trip } from '../models/trip.model';
import type { TripRepository } from './trip.repository';

const DB_NAME = 'travel-organizer';
const DB_VERSION = 1;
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
      upgrade(db) {
        db.createObjectStore(TRIPS_STORE, { keyPath: 'id' });
      },
    });
    return this.dbPromise;
  }
}
