import { ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../auth/auth.service';
import { FakeAuthSdk, provideFakeAuth, TEST_USER } from '../auth/fake-auth-sdk.fixture';
import { testEntryDraft } from '../models/test-entries.fixture';
import type { Trip } from '../models/trip.model';
import { UserFacingError } from '../models/user-facing-error.model';
import { TRIP_LABELS } from '../../shared/labels.constants';
import {
  FirestoreTripRepository,
  WRITE_CONFIRMATION_TIMEOUT_MS,
} from './firestore-trip.repository';
import { TRIP_DOCUMENT_MAX_BYTES, type TripDocumentData } from './firestore-trip-mapping.util';
import type { StoredTripDocument, TripDocumentStore } from './trip-document-store.model';
import { TRIP_DOCUMENT_STORE } from './trip-document-store.token';

/** In-memory users/{uid}/trips; writes are applied at once and confirmed at once. */
class FakeTripDocumentStore implements TripDocumentStore {
  readonly docs = new Map<string, TripDocumentData>();

  async getAll(uid: string): Promise<StoredTripDocument[]> {
    const prefix = `${uid}/`;
    return [...this.docs]
      .filter(([key]) => key.startsWith(prefix))
      .map(([key, data]) => ({ id: key.slice(prefix.length), data: structuredClone(data) }));
  }

  async get(uid: string, id: string): Promise<TripDocumentData | undefined> {
    const data = this.docs.get(`${uid}/${id}`);
    return data && structuredClone(data);
  }

  async set(uid: string, id: string, data: TripDocumentData): Promise<void> {
    this.docs.set(`${uid}/${id}`, structuredClone(data));
  }

  async delete(uid: string, id: string): Promise<void> {
    this.docs.delete(`${uid}/${id}`);
  }
}

const TRIP: Trip = {
  id: 't1',
  name: 'Lisbona',
  status: 'to-organize',
  adults: 2,
  notes: undefined,
  entries: [{ ...testEntryDraft(), id: 'e1', link: undefined }],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
};

describe('FirestoreTripRepository', () => {
  let sdk: FakeAuthSdk;
  let store: FakeTripDocumentStore;
  let loadStore: ReturnType<typeof vi.fn<() => Promise<TripDocumentStore>>>;
  let handleError: ReturnType<typeof vi.fn>;

  function setup(signedIn = true): FirestoreTripRepository {
    sdk = new FakeAuthSdk();
    store = new FakeTripDocumentStore();
    loadStore = vi.fn(async () => store);
    handleError = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideFakeAuth(sdk),
        { provide: TRIP_DOCUMENT_STORE, useValue: loadStore },
        { provide: ErrorHandler, useValue: { handleError } },
        FirestoreTripRepository,
      ],
    });
    TestBed.inject(AuthService);
    sdk.restore(signedIn ? TEST_USER : null);
    return TestBed.inject(FirestoreTripRepository);
  }

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('does not load Firestore until the trips are needed', async () => {
    const repository = setup();
    expect(loadStore).not.toHaveBeenCalled();

    await repository.getAll();
    expect(loadStore).toHaveBeenCalled();
  });

  it('stores each trip at users/{uid}/trips/{tripId}, without id or undefined values', async () => {
    const repository = setup();

    await repository.save(TRIP);

    const stored = store.docs.get(`${TEST_USER.uid}/t1`)!;
    expect(stored).toBeDefined();
    expect('id' in stored).toBe(false);
    expect('notes' in stored).toBe(false);
    expect(stored['createdAt']).toBe(TRIP.createdAt);
  });

  it('reads back what it saved', async () => {
    const repository = setup();
    await repository.save(TRIP);
    await repository.save({ ...TRIP, id: 't2', name: 'Praga' });

    expect(await repository.getById('t1')).toEqual(TRIP);
    expect(await repository.getById('missing')).toBeUndefined();
    expect((await repository.getAll()).map((trip) => trip.name).sort()).toEqual([
      'Lisbona',
      'Praga',
    ]);
  });

  it('deletes a trip', async () => {
    const repository = setup();
    await repository.save(TRIP);

    await repository.delete('t1');

    expect(await repository.getAll()).toEqual([]);
  });

  it('only reads the trips of the signed-in user', async () => {
    const repository = setup();
    await store.set('someone-else', 'x', { name: 'Altro' });

    expect(await repository.getAll()).toEqual([]);
  });

  it('refuses to work without a signed-in user', async () => {
    const repository = setup(false);

    await expect(repository.getAll()).rejects.toThrow('signed-in user');
    await expect(repository.save(TRIP)).rejects.toThrow('signed-in user');
  });

  it('refuses a trip too large for one Firestore document, with an Italian message', async () => {
    const repository = setup();
    const set = vi.spyOn(store, 'set');
    const huge: Trip = { ...TRIP, notes: 'x'.repeat(TRIP_DOCUMENT_MAX_BYTES) };

    const error = await repository.save(huge).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(UserFacingError);
    expect((error as Error).message).toBe(TRIP_LABELS.tooLarge);
    expect(set).not.toHaveBeenCalled();
  });

  it('accepts a trip just under the limit', async () => {
    const repository = setup();
    await expect(
      repository.save({ ...TRIP, notes: 'x'.repeat(TRIP_DOCUMENT_MAX_BYTES - 5_000) }),
    ).resolves.toBeUndefined();
  });

  it('passes an online write rejection on to the caller', async () => {
    const repository = setup();
    vi.spyOn(store, 'set').mockRejectedValue(new Error('permission-denied'));

    await expect(repository.save(TRIP)).rejects.toThrow('permission-denied');
    expect(handleError).not.toHaveBeenCalled();
  });

  describe('writes waiting for the server', () => {
    it('carries on after the timeout and reports a later rejection', async () => {
      vi.useFakeTimers();
      const repository = setup();
      let reject!: (e: Error) => void;
      vi.spyOn(store, 'set').mockReturnValue(new Promise((_, r) => (reject = r)));

      let saved = false;
      const pending = repository.save(TRIP).then(() => (saved = true));
      await vi.advanceTimersByTimeAsync(WRITE_CONFIRMATION_TIMEOUT_MS - 1);
      expect(saved).toBe(false);

      await vi.advanceTimersByTimeAsync(1);
      await pending;
      expect(saved).toBe(true);

      reject(new Error('permission-denied'));
      await vi.advanceTimersByTimeAsync(0);
      expect(handleError).toHaveBeenCalledWith(new Error('permission-denied'));
    });

    it('does not wait at all when the browser is offline', async () => {
      const repository = setup();
      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
      vi.spyOn(store, 'delete').mockReturnValue(new Promise(() => undefined));

      await expect(repository.delete('t1')).resolves.toBeUndefined();
    });
  });
});
