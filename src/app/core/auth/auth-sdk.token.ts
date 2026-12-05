import { InjectionToken } from '@angular/core';

/** The signed-in user, as the app sees it. */
export interface AuthUser {
  readonly uid: string;
  readonly email: string | null;
}

/**
 * The few Firebase Authentication calls the app uses, behind a port so that AuthService
 * can be unit-tested with a fake (fake-auth-sdk.fixture.ts) and never touches the real
 * SDK in tests. Errors are the SDK's own, with a `code` such as "auth/invalid-credential"
 * (see auth-errors.util.ts).
 */
export interface AuthSdk {
  /**
   * Calls `next` once the persisted session has been restored (with the user, or null),
   * then on every sign-in and sign-out, also those made in other tabs. Returns the
   * function that stops listening.
   */
  onAuthStateChanged(next: (user: AuthUser | null) => void): () => void;
  signIn(email: string, password: string): Promise<AuthUser>;
  signOut(): Promise<void>;
  sendPasswordResetEmail(email: string): Promise<void>;
}

/**
 * No default factory: provideFirebaseAuth() (app.config.ts) binds the real SDK, tests
 * bind FakeAuthSdk.
 */
export const AUTH_SDK = new InjectionToken<AuthSdk>('AUTH_SDK');
