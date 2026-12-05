import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { InMemoryTripRepository } from '../data/in-memory-trip.repository';
import { TRIP_REPOSITORY } from '../data/trip.repository';
import { TripStore } from '../state/trip.store';
import { AuthService } from './auth.service';
import { FakeAuthSdk, provideFakeAuth, TEST_USER } from './fake-auth-sdk.fixture';
import { SessionService } from './session.service';

describe('SessionService', () => {
  let sdk: FakeAuthSdk;
  let navigate: ReturnType<typeof vi.spyOn>;

  function setup(): AuthService {
    sdk = new FakeAuthSdk();
    TestBed.configureTestingModule({
      providers: [
        provideFakeAuth(sdk),
        provideRouter([]),
        {
          provide: TRIP_REPOSITORY,
          useValue: new InMemoryTripRepository([
            {
              id: 't1',
              name: 'Lisbona',
              status: 'to-organize',
              adults: 1,
              entries: [],
              createdAt: '2026-01-01T00:00:00.000Z',
              updatedAt: '2026-01-01T00:00:00.000Z',
            },
          ]),
        },
      ],
    });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const auth = TestBed.inject(AuthService);
    TestBed.inject(SessionService).start();
    return auth;
  }

  it('clears the trips and opens the login page when the user signs out', async () => {
    const auth = setup();
    sdk.restore(TEST_USER);
    const store = TestBed.inject(TripStore);
    await store.load();
    expect(store.trips()).toHaveLength(1);

    await auth.logout();

    await vi.waitFor(() => expect(navigate).toHaveBeenCalledExactlyOnceWith(['/', 'login']));
    expect(store.trips()).toEqual([]);
    expect(store.loaded()).toBe(false);
  });

  it('opens the login page when another tab signs out', async () => {
    setup();
    sdk.restore(TEST_USER);

    sdk.restore(null);

    await vi.waitFor(() => expect(navigate).toHaveBeenCalledExactlyOnceWith(['/', 'login']));
  });

  it('does nothing on a signed-out start (the guards handle it)', async () => {
    setup();
    sdk.restore(null);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(navigate).not.toHaveBeenCalled();
  });

  it('subscribes only once when started twice', async () => {
    const auth = setup();
    TestBed.inject(SessionService).start();
    sdk.restore(TEST_USER);

    await auth.logout();

    await vi.waitFor(() => expect(navigate).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(navigate).toHaveBeenCalledTimes(1);
  });
});
