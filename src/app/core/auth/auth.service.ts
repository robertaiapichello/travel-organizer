import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { AUTH_SDK, type AuthUser } from './auth-sdk.token';

export type AuthStatus = 'loading' | 'signedIn' | 'signedOut';

/**
 * Authentication state as signals. `status` is 'loading' until the persisted session
 * has been restored, then 'signedIn' or 'signedOut'. There is no sign-up: the only
 * account is created in the Firebase console.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly sdk = inject(AUTH_SDK);

  private readonly _user = signal<AuthUser | null>(null);
  private readonly _status = signal<AuthStatus>('loading');
  private readonly signedOutListeners = new Set<() => void>();
  private readonly resolved: Promise<void>;

  readonly user = this._user.asReadonly();
  readonly status = this._status.asReadonly();
  readonly uid = computed(() => this._user()?.uid ?? null);

  constructor() {
    let markResolved!: () => void;
    this.resolved = new Promise((resolve) => (markResolved = resolve));
    const stop = this.sdk.onAuthStateChanged((user) => {
      this.setUser(user);
      markResolved();
    });
    inject(DestroyRef).onDestroy(stop);
  }

  /** Resolves with the status once the persisted session has been restored. */
  async whenResolved(): Promise<Exclude<AuthStatus, 'loading'>> {
    await this.resolved;
    return this._status() === 'signedIn' ? 'signedIn' : 'signedOut';
  }

  /** Rejects with the SDK error (map it with loginErrorMessage). */
  async login(email: string, password: string): Promise<void> {
    this.setUser(await this.sdk.signIn(email.trim(), password));
  }

  async logout(): Promise<void> {
    await this.sdk.signOut();
    this.setUser(null);
  }

  /** Rejects with the SDK error (map it with passwordResetErrorMessage). */
  sendPasswordReset(email: string): Promise<void> {
    return this.sdk.sendPasswordResetEmail(email.trim());
  }

  /**
   * Calls `listener` every time a signed-in user signs out: with logout() or in another
   * tab. Returns the function that removes the listener.
   */
  onSignedOut(listener: () => void): () => void {
    this.signedOutListeners.add(listener);
    return () => this.signedOutListeners.delete(listener);
  }

  private setUser(user: AuthUser | null): void {
    const wasSignedIn = this._user() !== null;
    this._user.set(user);
    this._status.set(user ? 'signedIn' : 'signedOut');
    if (wasSignedIn && !user) {
      this.signedOutListeners.forEach((listener) => listener());
    }
  }
}
