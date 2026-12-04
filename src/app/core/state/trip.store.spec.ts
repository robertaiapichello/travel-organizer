import { TestBed } from '@angular/core/testing';
import { InMemoryTripRepository } from '../data/in-memory-trip.repository';
import { TRIP_REPOSITORY, type TripRepository } from '../data/trip.repository';
import { pricePerAdult } from '../models/trip-rules';
import type { Trip, TripEntryDraft } from '../models/trip.model';
import { TripStore } from './trip.store';

const entryDraft: TripEntryDraft = {
  origin: 'Bari',
  destination: 'Lisbona',
  departureDate: '2026-05-10',
  returnDate: '2026-05-17',
  totalPrice: 300,
  direct: true,
  baggage: 'carry-on',
};

function setup(repository: TripRepository = new InMemoryTripRepository()) {
  TestBed.configureTestingModule({
    providers: [{ provide: TRIP_REPOSITORY, useValue: repository }],
  });
  return { store: TestBed.inject(TripStore), repository };
}

describe('TripStore', () => {
  afterEach(() => vi.useRealTimers());

  describe('load', () => {
    it('loads trips from the repository and toggles loading', async () => {
      const existing: Trip = {
        id: 't1',
        name: 'Esistente',
        status: 'organized',
        adults: 2,
        entries: [],
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      };
      const { store } = setup(new InMemoryTripRepository([existing]));

      const pending = store.load();
      expect(store.loading()).toBe(true);
      await pending;

      expect(store.loading()).toBe(false);
      expect(store.loaded()).toBe(true);
      expect(store.trips()).toEqual([existing]);
    });

    it('exposes the error when the repository fails', async () => {
      const repository = new InMemoryTripRepository();
      vi.spyOn(repository, 'getAll').mockRejectedValue(new Error('IndexedDB non disponibile'));
      const { store } = setup(repository);

      await store.load();

      expect(store.error()).toBe('IndexedDB non disponibile');
      expect(store.loading()).toBe(false);
      expect(store.loaded()).toBe(false);
    });
  });

  describe('trips', () => {
    it('creates a trip with id, timestamps and no entries, and persists it', async () => {
      vi.useFakeTimers({ now: new Date('2026-03-01T10:00:00.000Z'), toFake: ['Date'] });
      const { store, repository } = setup();

      const trip = await store.createTrip({ name: 'Portogallo', status: 'to-organize', adults: 2 });

      expect(trip.id).toMatch(/^[0-9a-f-]{36}$/);
      expect(trip.entries).toEqual([]);
      expect(trip.createdAt).toBe('2026-03-01T10:00:00.000Z');
      expect(trip.updatedAt).toBe(trip.createdAt);
      expect(store.trips()).toEqual([trip]);
      expect(await repository.getById(trip.id)).toEqual(trip);
    });

    it('rejects invalid adults', async () => {
      const { store } = setup();
      await expect(
        store.createTrip({ name: 'X', status: 'to-organize', adults: 0 }),
      ).rejects.toThrow(RangeError);
      await expect(
        store.createTrip({ name: 'X', status: 'to-organize', adults: 1.5 }),
      ).rejects.toThrow(RangeError);
      expect(store.trips()).toEqual([]);
    });

    it('updates a trip, keeping createdAt and bumping updatedAt', async () => {
      vi.useFakeTimers({ now: new Date('2026-03-01T10:00:00.000Z'), toFake: ['Date'] });
      const { store, repository } = setup();
      const trip = await store.createTrip({ name: 'Portogallo', status: 'to-organize', adults: 2 });

      vi.setSystemTime(new Date('2026-03-02T08:30:00.000Z'));
      const updated = await store.updateTrip(trip.id, {
        name: 'Portogallo 2026',
        status: 'organized',
      });

      expect(updated.name).toBe('Portogallo 2026');
      expect(updated.status).toBe('organized');
      expect(updated.createdAt).toBe('2026-03-01T10:00:00.000Z');
      expect(updated.updatedAt).toBe('2026-03-02T08:30:00.000Z');
      expect(await repository.getById(trip.id)).toEqual(updated);
    });

    it('does not change entry totals when the trip adults change', async () => {
      const { store, repository } = setup();
      const trip = await store.createTrip({ name: 'Lisbona', status: 'to-organize', adults: 2 });
      const entry = await store.addEntry(trip.id, entryDraft);
      expect(pricePerAdult(entry.totalPrice, 2)).toBe(150);

      const updated = await store.updateTrip(trip.id, { adults: 3 });

      expect(updated.adults).toBe(3);
      expect(updated.entries[0].totalPrice).toBe(300);
      expect((await repository.getById(trip.id))?.entries[0].totalPrice).toBe(300);
      expect(pricePerAdult(updated.entries[0].totalPrice, updated.adults)).toBe(100);
    });

    it('rejects an update with invalid adults and leaves state unchanged', async () => {
      const { store } = setup();
      const trip = await store.createTrip({ name: 'X', status: 'to-organize', adults: 2 });

      await expect(store.updateTrip(trip.id, { adults: 0 })).rejects.toThrow(RangeError);
      expect(store.tripById(trip.id)()?.adults).toBe(2);
    });

    it('rejects updates of unknown trips', async () => {
      const { store } = setup();
      await expect(store.updateTrip('missing', { name: 'X' })).rejects.toThrow('not found');
    });

    it('deletes a trip from state and repository', async () => {
      const { store, repository } = setup();
      const trip = await store.createTrip({ name: 'X', status: 'to-organize', adults: 1 });

      await store.deleteTrip(trip.id);

      expect(store.trips()).toEqual([]);
      expect(await repository.getById(trip.id)).toBeUndefined();
    });

    it('keeps state and records the error when persisting fails', async () => {
      const repository = new InMemoryTripRepository();
      const { store } = setup(repository);
      vi.spyOn(repository, 'save').mockRejectedValue(new Error('quota exceeded'));

      await expect(
        store.createTrip({ name: 'X', status: 'to-organize', adults: 1 }),
      ).rejects.toThrow('quota exceeded');
      expect(store.trips()).toEqual([]);
      expect(store.error()).toBe('quota exceeded');
    });

    it('lists the most recently updated trip first', async () => {
      vi.useFakeTimers({ now: new Date('2026-03-01T10:00:00.000Z'), toFake: ['Date'] });
      const { store } = setup();
      const first = await store.createTrip({ name: 'A', status: 'to-organize', adults: 1 });
      vi.setSystemTime(new Date('2026-03-02T10:00:00.000Z'));
      await store.createTrip({ name: 'B', status: 'to-organize', adults: 1 });
      vi.setSystemTime(new Date('2026-03-03T10:00:00.000Z'));
      await store.updateTrip(first.id, { notes: 'aggiornato' });

      expect(store.trips().map((t) => t.name)).toEqual(['A', 'B']);
    });
  });

  describe('entries', () => {
    it('adds an entry with a generated id and bumps updatedAt', async () => {
      vi.useFakeTimers({ now: new Date('2026-03-01T10:00:00.000Z'), toFake: ['Date'] });
      const { store, repository } = setup();
      const trip = await store.createTrip({ name: 'X', status: 'to-organize', adults: 2 });

      vi.setSystemTime(new Date('2026-03-05T10:00:00.000Z'));
      const entry = await store.addEntry(trip.id, entryDraft);

      expect(entry).toEqual({ ...entryDraft, id: expect.any(String) });
      const stored = store.tripById(trip.id)();
      expect(stored?.entries).toEqual([entry]);
      expect(stored?.updatedAt).toBe('2026-03-05T10:00:00.000Z');
      expect((await repository.getById(trip.id))?.entries).toEqual([entry]);
    });

    it('rejects an entry whose return date is before departure', async () => {
      const { store } = setup();
      const trip = await store.createTrip({ name: 'X', status: 'to-organize', adults: 2 });

      await expect(
        store.addEntry(trip.id, { ...entryDraft, returnDate: '2026-05-01' }),
      ).rejects.toThrow(RangeError);
      expect(store.tripById(trip.id)()?.entries).toEqual([]);
    });

    it('rejects a negative price', async () => {
      const { store } = setup();
      const trip = await store.createTrip({ name: 'X', status: 'to-organize', adults: 2 });

      await expect(store.addEntry(trip.id, { ...entryDraft, totalPrice: -1 })).rejects.toThrow(
        RangeError,
      );
    });

    it('updates an entry', async () => {
      const { store } = setup();
      const trip = await store.createTrip({ name: 'X', status: 'to-organize', adults: 2 });
      const entry = await store.addEntry(trip.id, entryDraft);

      const updated = await store.updateEntry(trip.id, entry.id, {
        totalPrice: 420,
        direct: false,
      });

      expect(updated).toEqual({ ...entry, totalPrice: 420, direct: false });
      expect(store.tripById(trip.id)()?.entries).toEqual([updated]);
    });

    it('rejects updates of unknown entries', async () => {
      const { store } = setup();
      const trip = await store.createTrip({ name: 'X', status: 'to-organize', adults: 2 });

      await expect(store.updateEntry(trip.id, 'missing', { totalPrice: 1 })).rejects.toThrow(
        'not found',
      );
    });

    it('removes an entry', async () => {
      const { store, repository } = setup();
      const trip = await store.createTrip({ name: 'X', status: 'to-organize', adults: 2 });
      const keep = await store.addEntry(trip.id, entryDraft);
      const remove = await store.addEntry(trip.id, { ...entryDraft, destination: 'Porto' });

      await store.removeEntry(trip.id, remove.id);

      expect(store.tripById(trip.id)()?.entries).toEqual([keep]);
      expect((await repository.getById(trip.id))?.entries).toEqual([keep]);
    });
  });
});
