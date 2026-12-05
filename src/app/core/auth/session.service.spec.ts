import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { FakeAuthSdk, provideFakeAuth, TEST_USER } from './fake-auth-sdk.fixture';
import { SessionService } from './session.service';

describe('SessionService', () => {
  let sdk: FakeAuthSdk;
  let navigate: ReturnType<typeof vi.spyOn>;

  function setup(): AuthService {
    sdk = new FakeAuthSdk();
    TestBed.configureTestingModule({ providers: [provideFakeAuth(sdk), provideRouter([])] });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const auth = TestBed.inject(AuthService);
    TestBed.inject(SessionService).start();
    return auth;
  }

  it('opens the login page when the user signs out', async () => {
    const auth = setup();
    sdk.restore(TEST_USER);

    await auth.logout();

    expect(navigate).toHaveBeenCalledExactlyOnceWith(['/', 'login']);
  });

  it('opens the login page when another tab signs out', () => {
    setup();
    sdk.restore(TEST_USER);

    sdk.restore(null);

    expect(navigate).toHaveBeenCalledExactlyOnceWith(['/', 'login']);
  });

  it('does nothing on a signed-out start (the guards handle it)', () => {
    setup();
    sdk.restore(null);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('subscribes only once when started twice', async () => {
    const auth = setup();
    TestBed.inject(SessionService).start();
    sdk.restore(TEST_USER);

    await auth.logout();

    expect(navigate).toHaveBeenCalledTimes(1);
  });
});
