import { TestBed } from '@angular/core/testing';
import { InMemoryTripRepository } from '../data/in-memory-trip.repository';
import { TRIP_REPOSITORY, type TripRepository } from '../data/trip.repository';
import { pricePerAdult } from '../models/trip-rules.util';
import { TEST_AIRPORTS } from '../airports/test-airports.fixture';
import { testEntryDraft, testLeg } from '../models/test-entries.fixture';
import type { Trip, TripEntryDraft } from '../models/trip.model';
import { TripStore } from './trip.store';

const entryDraft: TripEntryDraft = testEntryDraft();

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
      vi.spyOn(repository, 'getAll').mockRejectedValue(new Error('repository unavailable'));
      const { store } = setup(repository);

      await store.load();

      expect(store.error()).toBe('repository unavailable');
      expect(store.loading()).toBe(false);
      expect(store.loaded()).toBe(false);
    });
  });

  describe('refresh and reset', () => {
    const existing: Trip = {
      id: 't1',
      name: 'Esistente',
      status: 'organized',
      adults: 2,
      entries: [],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };

    it('records when the trips were last read', async () => {
      vi.useFakeTimers({ now: new Date('2026-03-01T10:00:00.000Z'), toFake: ['Date'] });
      const { store } = setup(new InMemoryTripRepository([existing]));
      expect(store.syncedAt()).toBeNull();

      await store.load();

      expect(store.syncedAt()).toBe(Date.parse('2026-03-01T10:00:00.000Z'));
    });

    it('reloads in the background, without a loading state, picking up other devices', async () => {
      const repository = new InMemoryTripRepository([existing]);
      const { store } = setup(repository);
      await store.load();
      await repository.save({ ...existing, id: 't2', name: 'Da un altro dispositivo' });

      const pending = store.refresh();
      expect(store.loading()).toBe(false);
      await pending;

      expect(
        store
          .trips()
          .map((t) => t.id)
          .sort(),
      ).toEqual(['t1', 't2']);
    });

    it('does nothing before the first load', async () => {
      const repository = new InMemoryTripRepository([existing]);
      const getAll = vi.spyOn(repository, 'getAll');
      const { store } = setup(repository);

      await store.refresh();

      expect(getAll).not.toHaveBeenCalled();
      expect(store.loaded()).toBe(false);
    });

    it('keeps the trips shown when a background reload fails', async () => {
      const repository = new InMemoryTripRepository([existing]);
      const { store } = setup(repository);
      await store.load();
      vi.spyOn(repository, 'getAll').mockRejectedValue(new Error('offline'));
      vi.spyOn(console, 'warn').mockImplementation(() => undefined);

      await store.refresh();

      expect(store.trips()).toEqual([existing]);
      expect(store.error()).toBeNull();
    });

    it('drops a background reload that a change has overtaken', async () => {
      const repository = new InMemoryTripRepository([existing]);
      const { store } = setup(repository);
      await store.load();
      let release!: (trips: Trip[]) => void;
      vi.spyOn(repository, 'getAll').mockReturnValueOnce(
        new Promise<Trip[]>((resolve) => (release = resolve)),
      );

      const refresh = store.refresh();
      const created = await store.createTrip({ name: 'Nuovo', status: 'to-organize', adults: 1 });
      release([existing]);
      await refresh;

      expect(store.tripById(created.id)()).toBeDefined();
    });

    it('forgets every trip on reset, also those of a load still running', async () => {
      const repository = new InMemoryTripRepository([existing]);
      const { store } = setup(repository);
      await store.load();
      expect(store.trips()).toHaveLength(1);

      store.reset();
      expect(store.trips()).toEqual([]);
      expect(store.loaded()).toBe(false);
      expect(store.syncedAt()).toBeNull();

      const pending = store.load();
      store.reset();
      await pending;
      expect(store.trips()).toEqual([]);
      expect(store.loaded()).toBe(false);
      expect(store.loading()).toBe(false);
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

  describe('importTrip', () => {
    const existing: Trip = {
      id: 'same-id',
      name: 'Esistente',
      status: 'organized',
      adults: 2,
      entries: [],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };

    it('always creates a NEW trip: new trip and destination ids, fresh timestamps', async () => {
      vi.useFakeTimers({ now: new Date('2026-12-09T10:00:00.000Z'), toFake: ['Date'] });
      const { store, repository } = setup(new InMemoryTripRepository([existing]));
      await store.load();

      const imported = await store.importTrip({
        trip: { name: 'Esistente', status: 'archived', adults: 3, notes: 'Da backup' },
        entries: [entryDraft, { ...entryDraft, totalPrice: 10 }],
      });

      expect(imported.id).not.toBe(existing.id);
      expect(imported).toMatchObject({ name: 'Esistente', status: 'archived', adults: 3 });
      expect(imported.createdAt).toBe('2026-12-09T10:00:00.000Z');
      expect(imported.updatedAt).toBe('2026-12-09T10:00:00.000Z');
      expect(imported.entries.map(({ id, ...rest }) => [typeof id, rest])).toEqual([
        ['string', entryDraft],
        ['string', { ...entryDraft, totalPrice: 10 }],
      ]);
      expect(new Set(imported.entries.map((e) => e.id)).size).toBe(2);
      // The existing trip is untouched.
      expect(await repository.getById(existing.id)).toEqual(existing);
      expect(await repository.getById(imported.id)).toEqual(imported);
      expect(store.trips().map((t) => t.id)).toContain(imported.id);
      expect(store.trips()).toHaveLength(2);
    });

    it('applies the store rules and persists nothing when they fail', async () => {
      const { store, repository } = setup();
      await expect(
        store.importTrip({ trip: { name: 'X', status: 'organized', adults: 0 }, entries: [] }),
      ).rejects.toThrow(RangeError);
      await expect(
        store.importTrip({
          trip: { name: 'X', status: 'organized', adults: 1 },
          entries: [{ ...entryDraft, totalPrice: -1 }],
        }),
      ).rejects.toThrow(RangeError);
      expect(await repository.getAll()).toEqual([]);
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

    describe('rejects entries that break the flight leg invariants', () => {
      const invalid: Record<string, Partial<TripEntryDraft>> = {
        'same origin and destination airport': { destination: TEST_AIRPORTS.BRI },
        'an inbound leg without a return date': { returnDate: undefined },
        'a return date without an inbound leg': { inbound: undefined },
        'an invalid time': { outbound: testLeg('7:00', '08:40') },
        'stopovers on a direct leg': {
          outbound: {
            ...testLeg('07:00', '12:00'),
            stopovers: [
              { airport: TEST_AIRPORTS.FCO, arrivalTime: '08:05', departureTime: '09:00' },
            ],
          },
        },
        'an inbound departing before the outbound arrives (same date)': {
          returnDate: '2026-05-10',
          inbound: testLeg('08:00', '09:40'),
        },
      };

      for (const [name, change] of Object.entries(invalid)) {
        it(name, async () => {
          const { store } = setup();
          const trip = await store.createTrip({ name: 'X', status: 'to-organize', adults: 2 });

          await expect(store.addEntry(trip.id, { ...entryDraft, ...change })).rejects.toThrow(
            RangeError,
          );
          expect(store.tripById(trip.id)()?.entries).toEqual([]);
        });
      }

      it('also on update', async () => {
        const { store } = setup();
        const trip = await store.createTrip({ name: 'X', status: 'to-organize', adults: 2 });
        const entry = await store.addEntry(trip.id, entryDraft);

        await expect(
          store.updateEntry(trip.id, entry.id, { returnDate: undefined }),
        ).rejects.toThrow(RangeError);
        expect(store.tripById(trip.id)()?.entries).toEqual([entry]);
      });
    });

    it('accepts a one-way entry and a same-day return after the arrival', async () => {
      const { store } = setup();
      const trip = await store.createTrip({ name: 'X', status: 'to-organize', adults: 2 });

      await store.addEntry(trip.id, { ...entryDraft, returnDate: undefined, inbound: undefined });
      await store.addEntry(trip.id, {
        ...entryDraft,
        returnDate: '2026-05-10',
        inbound: testLeg('20:00', '21:40'),
      });
      expect(store.tripById(trip.id)()?.entries).toHaveLength(2);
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

      const outbound = { ...entry.outbound, direct: false };
      const updated = await store.updateEntry(trip.id, entry.id, { totalPrice: 420, outbound });

      expect(updated).toEqual({ ...entry, totalPrice: 420, outbound });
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
      const remove = await store.addEntry(trip.id, {
        ...entryDraft,
        destination: TEST_AIRPORTS.FCO,
      });

      await store.removeEntry(trip.id, remove.id);

      expect(store.tripById(trip.id)()?.entries).toEqual([keep]);
      expect((await repository.getById(trip.id))?.entries).toEqual([keep]);
    });
  });
});
