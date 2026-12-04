import type { Trip } from '../models/trip.model';
import type { TripRepository } from './trip.repository';

/**
 * Non-persistent TripRepository, used as a fake in unit tests.
 * Stores deep copies so callers can't mutate stored state by reference.
 */
export class InMemoryTripRepository implements TripRepository {
  private readonly trips = new Map<string, Trip>();

  constructor(initial: Trip[] = []) {
    initial.forEach((trip) => this.trips.set(trip.id, structuredClone(trip)));
  }

  async getAll(): Promise<Trip[]> {
    return [...this.trips.values()].map((trip) => structuredClone(trip));
  }

  async getById(id: string): Promise<Trip | undefined> {
    const trip = this.trips.get(id);
    return trip && structuredClone(trip);
  }

  async save(trip: Trip): Promise<void> {
    this.trips.set(trip.id, structuredClone(trip));
  }

  async delete(id: string): Promise<void> {
    this.trips.delete(id);
  }
}
