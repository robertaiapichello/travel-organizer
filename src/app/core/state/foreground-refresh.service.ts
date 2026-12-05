import { DestroyRef, DOCUMENT, inject, Injectable } from '@angular/core';
import { AuthService } from '../auth/auth.service';
import { TripStore } from './trip.store';

/** Minimum time between two foreground reloads of the trips. */
export const FOREGROUND_REFRESH_INTERVAL_MS = 30_000;

/**
 * Multi-device freshness without realtime listeners: when the app returns to the
 * foreground (visibilitychange), the trips are reloaded in the background, at most once
 * every FOREGROUND_REFRESH_INTERVAL_MS, so changes made on another device show up.
 */
@Injectable({ providedIn: 'root' })
export class ForegroundRefreshService {
  private readonly document = inject(DOCUMENT);
  private readonly auth = inject(AuthService);
  private readonly store = inject(TripStore);
  private readonly destroyRef = inject(DestroyRef);
  private lastAttempt = 0;
  private started = false;

  /** Called once, when the trips feature is first opened (see trips.routes.ts). */
  start(): void {
    if (this.started) {
      return;
    }
    this.started = true;
    const listener = () => this.onVisibilityChange();
    this.document.addEventListener('visibilitychange', listener);
    this.destroyRef.onDestroy(() =>
      this.document.removeEventListener('visibilitychange', listener),
    );
  }

  private onVisibilityChange(): void {
    if (this.document.visibilityState !== 'visible') {
      return;
    }
    if (this.auth.status() !== 'signedIn' || !this.store.loaded()) {
      return;
    }
    const now = Date.now();
    const last = Math.max(this.lastAttempt, this.store.syncedAt() ?? 0);
    if (now - last < FOREGROUND_REFRESH_INTERVAL_MS) {
      return;
    }
    this.lastAttempt = now;
    void this.store.refresh();
  }
}
