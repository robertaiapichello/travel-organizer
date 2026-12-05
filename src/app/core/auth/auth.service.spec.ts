import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';
import { authError, FakeAuthSdk, provideFakeAuth, TEST_USER } from './fake-auth-sdk.fixture';

describe('AuthService', () => {
  let sdk: FakeAuthSdk;

  function setup(): AuthService {
    sdk = new FakeAuthSdk();
    TestBed.configureTestingModule({ providers: provideFakeAuth(sdk) });
    return TestBed.inject(AuthService);
  }

  it('is loading until the persisted session is restored', async () => {
    const auth = setup();
    let resolved = false;
    void auth.whenResolved().then(() => (resolved = true));
    await Promise.resolve();

    expect(auth.status()).toBe('loading');
    expect(auth.user()).toBeNull();
    expect(resolved).toBe(false);

    sdk.restore(TEST_USER);

    expect(await auth.whenResolved()).toBe('signedIn');
    expect(auth.status()).toBe('signedIn');
    expect(auth.user()).toEqual(TEST_USER);
    expect(auth.uid()).toBe(TEST_USER.uid);
  });

  it('resolves as signed out when there is no saved session', async () => {
    const auth = setup();
    sdk.restore(null);

    expect(await auth.whenResolved()).toBe('signedOut');
    expect(auth.status()).toBe('signedOut');
    expect(auth.uid()).toBeNull();
  });

  it('signs in with the trimmed email', async () => {
    const auth = setup();
    sdk.restore(null);
    const signIn = vi.spyOn(sdk, 'signIn');

    await auth.login(`  ${TEST_USER.email}  `, 'secret');

    expect(signIn).toHaveBeenCalledWith(TEST_USER.email, 'secret');
    expect(auth.status()).toBe('signedIn');
    expect(auth.user()).toEqual(TEST_USER);
  });

  it('rejects with the SDK error and stays signed out', async () => {
    const auth = setup();
    sdk.restore(null);

    await expect(auth.login(TEST_USER.email!, 'wrong')).rejects.toMatchObject({
      code: 'auth/invalid-credential',
    });
    expect(auth.status()).toBe('signedOut');
  });

  it('signs out and notifies the sign-out listeners once', async () => {
    const auth = setup();
    sdk.restore(TEST_USER);
    const listener = vi.fn();
    auth.onSignedOut(listener);

    await auth.logout();

    expect(auth.status()).toBe('signedOut');
    expect(auth.user()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('notifies the listeners when another tab signs out, and not on a signed-out start', () => {
    const auth = setup();
    const listener = vi.fn();
    const stop = auth.onSignedOut(listener);

    sdk.restore(null);
    expect(listener).not.toHaveBeenCalled();

    sdk.restore(TEST_USER);
    sdk.restore(null);
    expect(listener).toHaveBeenCalledTimes(1);

    stop();
    sdk.restore(TEST_USER);
    sdk.restore(null);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('sends the password reset email to the trimmed address', async () => {
    const auth = setup();
    const send = vi.spyOn(sdk, 'sendPasswordResetEmail');

    await auth.sendPasswordReset(' anna@example.com ');

    expect(send).toHaveBeenCalledWith('anna@example.com');
  });

  it('passes password reset failures on', async () => {
    const auth = setup();
    vi.spyOn(sdk, 'sendPasswordResetEmail').mockRejectedValue(
      authError('auth/network-request-failed'),
    );

    await expect(auth.sendPasswordReset('anna@example.com')).rejects.toMatchObject({
      code: 'auth/network-request-failed',
    });
  });

  it('stops listening to the SDK when destroyed', () => {
    setup();
    const listener = vi.fn();
    TestBed.inject(AuthService).onSignedOut(listener);
    sdk.restore(TEST_USER);

    TestBed.resetTestingModule();
    sdk.restore(null);

    expect(listener).not.toHaveBeenCalled();
  });
});
