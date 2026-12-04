import { computed, inject, Injectable, signal, type Signal } from '@angular/core';
import { TRIP_REPOSITORY } from '../data/trip.repository';
import { entryLegsProblem, isValidAdults, isValidDateRange } from '../models/trip-rules.util';
import type { Trip, TripDraft, TripEntry, TripEntryDraft } from '../models/trip.model';

/** Application state for trips. Persists every change through TRIP_REPOSITORY before updating state. */
@Injectable({ providedIn: 'root' })
export class TripStore {
  private readonly repository = inject(TRIP_REPOSITORY);

  private readonly _trips = signal<Trip[]>([]);
  private readonly _loading = signal(false);
  private readonly _loaded = signal(false);
  private readonly _error = signal<string | null>(null);

  /** All trips, most recently updated first. */
  readonly trips: Signal<Trip[]> = computed(() =>
    [...this._trips()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  );
  readonly loading = this._loading.asReadonly();
  /** True once load() has completed successfully at least once. */
  readonly loaded = this._loaded.asReadonly();
  readonly error = this._error.asReadonly();

  /** Reactive lookup of a single trip. */
  tripById(id: string): Signal<Trip | undefined> {
    return computed(() => this._trips().find((trip) => trip.id === id));
  }

  async load(): Promise<void> {
    this._loading.set(true);
    this._error.set(null);
    try {
      this._trips.set(await this.repository.getAll());
      this._loaded.set(true);
    } catch (e) {
      this._error.set(errorMessage(e));
    } finally {
      this._loading.set(false);
    }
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
    this._trips.update((trips) => trips.map((trip) => (trip.id === id ? next : trip)));
    return next;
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
