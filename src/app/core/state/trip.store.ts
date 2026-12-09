import { computed, inject, Injectable, signal, type Signal } from '@angular/core';
import { TRIP_REPOSITORY } from '../data/trip.repository';
import { entryLegsProblem, isValidAdults, isValidDateRange } from '../models/trip-rules.util';
import type { Trip, TripDraft, TripEntry, TripEntryDraft } from '../models/trip.model';
import type { TripImport } from '../export/trip-backup.model';

/** Application state for trips. Persists every change through TRIP_REPOSITORY before updating state. */
@Injectable({ providedIn: 'root' })
export class TripStore {
  private readonly repository = inject(TRIP_REPOSITORY);

  private readonly _trips = signal<Trip[]>([]);
  private readonly _loading = signal(false);
  private readonly _loaded = signal(false);
  private readonly _error = signal<string | null>(null);
  private readonly _syncedAt = signal<number | null>(null);
  /** Bumped by reset(): a load that started before it must not publish its result. */
  private session = 0;
  /** Bumped by every change: a refresh that started before it must not overwrite it. */
  private changes = 0;

  /** All trips, most recently updated first. */
  readonly trips: Signal<Trip[]> = computed(() =>
    [...this._trips()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  );
  readonly loading = this._loading.asReadonly();
  /** True once load() has completed successfully at least once. */
  readonly loaded = this._loaded.asReadonly();
  readonly error = this._error.asReadonly();
  /** When the trips were last read from the repository (epoch ms), null before. */
  readonly syncedAt = this._syncedAt.asReadonly();

  /** Reactive lookup of a single trip. */
  tripById(id: string): Signal<Trip | undefined> {
    return computed(() => this._trips().find((trip) => trip.id === id));
  }

  async load(): Promise<void> {
    const session = this.session;
    this._loading.set(true);
    this._error.set(null);
    try {
      const trips = await this.repository.getAll();
      if (session === this.session) {
        this.publish(trips);
      }
    } catch (e) {
      if (session === this.session) {
        this._error.set(errorMessage(e));
      }
    } finally {
      if (session === this.session) {
        this._loading.set(false);
      }
    }
  }

  /**
   * Reloads the trips in the background (e.g. when the app returns to the foreground):
   * no loading state, and a failure keeps the trips already shown. Does nothing before
   * the first successful load or while a load is running. If the trips change while it
   * runs, its (older) result is dropped.
   */
  async refresh(): Promise<void> {
    if (!this._loaded() || this._loading()) {
      return;
    }
    const { session, changes } = this;
    try {
      const trips = await this.repository.getAll();
      if (session === this.session && changes === this.changes) {
        this.publish(trips);
      }
    } catch (e) {
      console.warn('Background refresh of the trips failed', e);
    }
  }

  /** Forgets every trip (on sign-out): the next page load reads them again. */
  reset(): void {
    this.session++;
    this._trips.set([]);
    this._loading.set(false);
    this._loaded.set(false);
    this._error.set(null);
    this._syncedAt.set(null);
  }

  async createTrip(draft: TripDraft): Promise<Trip> {
    assertValidAdults(draft.adults);
    const now = timestamp();
    const trip: Trip = {
      ...draft,
      id: crypto.randomUUID(),
      entries: [],
      createdAt: now,
      updatedAt: now,
    };
    await this.persist(trip);
    this.changes++;
    this._trips.update((trips) => [...trips, trip]);
    return trip;
  }

  /**
   * Creates a trip from an imported backup, always as a NEW trip: new trip and
   * destination ids, fresh createdAt / updatedAt. Never overwrites an existing trip.
   * The same rules as createTrip and addEntry apply.
   */
  async importTrip({ trip: draft, entries }: TripImport): Promise<Trip> {
    assertValidAdults(draft.adults);
    entries.forEach(assertValidEntry);
    const now = timestamp();
    const trip: Trip = {
      ...draft,
      id: crypto.randomUUID(),
      entries: entries.map((entry) => ({ ...entry, id: crypto.randomUUID() })),
      createdAt: now,
      updatedAt: now,
    };
    await this.persist(trip);
    this.changes++;
    this._trips.update((trips) => [...trips, trip]);
    return trip;
  }

  /**
   * Updates the trip's own fields. Entries are untouched: in particular changing
   * `adults` never alters stored entry totals (per-adult prices are always derived).
   */
  async updateTrip(id: string, changes: Partial<TripDraft>): Promise<Trip> {
    if (changes.adults !== undefined) {
      assertValidAdults(changes.adults);
    }
    return this.mutate(id, (trip) => ({ ...trip, ...changes }));
  }

  async deleteTrip(id: string): Promise<void> {
    await this.run(() => this.repository.delete(id));
    this.changes++;
    this._trips.update((trips) => trips.filter((trip) => trip.id !== id));
  }

  async addEntry(tripId: string, draft: TripEntryDraft): Promise<TripEntry> {
    assertValidEntry(draft);
    const entry: TripEntry = { ...draft, id: crypto.randomUUID() };
    await this.mutate(tripId, (trip) => ({ ...trip, entries: [...trip.entries, entry] }));
    return entry;
  }

  async updateEntry(
    tripId: string,
    entryId: string,
    changes: Partial<TripEntryDraft>,
  ): Promise<TripEntry> {
    let updated: TripEntry | undefined;
    await this.mutate(tripId, (trip) => {
      const current = trip.entries.find((entry) => entry.id === entryId);
      if (!current) {
        throw new Error(`Entry ${entryId} not found in trip ${tripId}`);
      }
      updated = { ...current, ...changes, id: entryId };
      assertValidEntry(updated);
      return {
        ...trip,
        entries: trip.entries.map((entry) => (entry.id === entryId ? updated! : entry)),
      };
    });
    return updated!;
  }

  async removeEntry(tripId: string, entryId: string): Promise<void> {
    await this.mutate(tripId, (trip) => ({
      ...trip,
      entries: trip.entries.filter((entry) => entry.id !== entryId),
    }));
  }

  /** Applies `change` to a trip, bumps updatedAt, persists it, then publishes it to state. */
  private async mutate(id: string, change: (trip: Trip) => Trip): Promise<Trip> {
    const current = this._trips().find((trip) => trip.id === id);
    if (!current) {
      throw new Error(`Trip ${id} not found`);
    }
    const next: Trip = {
      ...change(current),
      id,
      createdAt: current.createdAt,
      updatedAt: timestamp(),
    };
    await this.persist(next);
    this.changes++;
    this._trips.update((trips) => trips.map((trip) => (trip.id === id ? next : trip)));
    return next;
  }

  private publish(trips: Trip[]): void {
    this._trips.set(trips);
    this._loaded.set(true);
    this._syncedAt.set(Date.now());
  }

  private persist(trip: Trip): Promise<void> {
    return this.run(() => this.repository.save(trip));
  }

  /** Runs a repository operation, recording a failure in `error` and rethrowing it. */
  private async run<T>(operation: () => Promise<T>): Promise<T> {
    this._error.set(null);
    try {
      return await operation();
    } catch (e) {
      this._error.set(errorMessage(e));
      throw e;
    }
  }
}

function timestamp(): string {
  return new Date().toISOString();
}

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

function assertValidAdults(adults: number): void {
  if (!isValidAdults(adults)) {
    throw new RangeError(`adults must be an integer >= 1, got ${adults}`);
  }
}

function assertValidEntry(entry: TripEntryDraft): void {
  if (!isValidDateRange(entry.departureDate, entry.returnDate)) {
    throw new RangeError('returnDate must be on or after departureDate');
  }
  if (!(entry.totalPrice >= 0)) {
    throw new RangeError(`totalPrice must be >= 0, got ${entry.totalPrice}`);
  }
  const problem = entryLegsProblem(entry);
  if (problem) {
    throw new RangeError(problem);
  }
}
