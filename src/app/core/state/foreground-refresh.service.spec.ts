import { TestBed } from '@angular/core/testing';
import { AuthService } from '../auth/auth.service';
import { FakeAuthSdk, provideFakeAuth, TEST_USER } from '../auth/fake-auth-sdk.fixture';
import { InMemoryTripRepository } from '../data/in-memory-trip.repository';
import { TRIP_REPOSITORY } from '../data/trip.repository';
import {
  FOREGROUND_REFRESH_INTERVAL_MS,
  ForegroundRefreshService,
} from './foreground-refresh.service';
import { TripStore } from './trip.store';

describe('ForegroundRefreshService', () => {
  let sdk: FakeAuthSdk;
  let store: TripStore;
  let refresh: ReturnType<typeof vi.spyOn>;
  let visibility: DocumentVisibilityState;

  async function setup({ signedIn = true, loaded = true } = {}): Promise<void> {
    vi.useFakeTimers({ now: new Date('2026-03-01T10:00:00.000Z'), toFake: ['Date'] });
    visibility = 'visible';
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
    sdk = new FakeAuthSdk();
    TestBed.configureTestingModule({
      providers: [
        provideFakeAuth(sdk),
        { provide: TRIP_REPOSITORY, useValue: new InMemoryTripRepository() },
      ],
    });
    TestBed.inject(AuthService);
    sdk.restore(signedIn ? TEST_USER : null);
    store = TestBed.inject(TripStore);
    if (loaded) {
      await store.load();
    }
    refresh = vi.spyOn(store, 'refresh');
    TestBed.inject(ForegroundRefreshService).start();
  }

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function hideAndShowAfter(ms: number): void {
    visibility = 'hidden';
    document.dispatchEvent(new Event('visibilitychange'));
    vi.setSystemTime(Date.now() + ms);
    visibility = 'visible';
    document.dispatchEvent(new Event('visibilitychange'));
  }

  it('reloads the trips when the app returns to the foreground', async () => {
    await setup();

    hideAndShowAfter(FOREGROUND_REFRESH_INTERVAL_MS);

    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('reloads at most once every 30 seconds', async () => {
    await setup();

    hideAndShowAfter(FOREGROUND_REFRESH_INTERVAL_MS - 1);
    expect(refresh).not.toHaveBeenCalled();

    hideAndShowAfter(1);
    expect(refresh).toHaveBeenCalledTimes(1);

    hideAndShowAfter(10_000);
    expect(refresh).toHaveBeenCalledTimes(1);

    hideAndShowAfter(FOREGROUND_REFRESH_INTERVAL_MS);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('does not reload when the app goes to the background', async () => {
    await setup();
    vi.setSystemTime(Date.now() + FOREGROUND_REFRESH_INTERVAL_MS);
    visibility = 'hidden';

    document.dispatchEvent(new Event('visibilitychange'));

    expect(refresh).not.toHaveBeenCalled();
  });

  it('does nothing when signed out or before the trips were first loaded', async () => {
    await setup({ signedIn: false, loaded: false });
    hideAndShowAfter(FOREGROUND_REFRESH_INTERVAL_MS);
    expect(refresh).not.toHaveBeenCalled();

    TestBed.resetTestingModule();
    await setup({ signedIn: true, loaded: false });
    hideAndShowAfter(FOREGROUND_REFRESH_INTERVAL_MS);
    expect(refresh).not.toHaveBeenCalled();
  });

  it('stops listening when destroyed', async () => {
    await setup();
    const spy = refresh;

    TestBed.resetTestingModule();
    hideAndShowAfter(FOREGROUND_REFRESH_INTERVAL_MS);

    expect(spy).not.toHaveBeenCalled();
  });
});
