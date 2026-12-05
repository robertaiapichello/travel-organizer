import type { Provider } from '@angular/core';
import { AUTH_SDK, type AuthSdk, type AuthUser } from './auth-sdk.token';

export const TEST_USER: AuthUser = { uid: 'test-uid', email: 'viaggiatrice@example.com' };

/** Error shaped like a Firebase Auth error, e.g. authError('auth/invalid-credential'). */
export function authError(code: string): Error & { code: string } {
  return Object.assign(new Error(`Firebase: Error (${code}).`), { code });
}

/**
 * In-memory stand-in for the Firebase Auth SDK. The persisted session is restored only
 * when the test calls restore(), so tests can observe the 'loading' state. Spy on the
 * methods (vi.spyOn) to make them fail or hang.
 */
export class FakeAuthSdk implements AuthSdk {
  /** The account that signIn() accepts. */
  account = { ...TEST_USER, password: 'secret' };
  private listener?: (user: AuthUser | null) => void;

  onAuthStateChanged(next: (user: AuthUser | null) => void): () => void {
    this.listener = next;
    return () => (this.listener = undefined);
  }

  /** Simulates the SDK restoring the persisted session (or another tab signing in/out). */
  restore(user: AuthUser | null): void {
    this.listener?.(user);
  }

  async signIn(email: string, password: string): Promise<AuthUser> {
    if (email !== this.account.email || password !== this.account.password) {
      throw authError('auth/invalid-credential');
    }
    return { uid: this.account.uid, email: this.account.email };
  }

  async signOut(): Promise<void> {
    this.listener?.(null);
  }

  async sendPasswordResetEmail(): Promise<void> {
    // Firebase answers the same way whether or not the account exists.
  }
}

/**
 * Provides AUTH_SDK (and FakeAuthSdk itself) with `sdk`. The session stays 'loading'
 * until the test calls `sdk.restore(user)` after AuthService has been created.
 */
export function provideFakeAuth(sdk = new FakeAuthSdk()): Provider[] {
  return [
    { provide: FakeAuthSdk, useValue: sdk },
    { provide: AUTH_SDK, useValue: sdk },
  ];
}
