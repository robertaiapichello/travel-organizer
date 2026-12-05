import { DestroyRef, inject, Injectable, Injector } from '@angular/core';
import { Router } from '@angular/router';
import { LOGIN_PATH } from './auth.guard';
import { AuthService } from './auth.service';

/**
 * What happens when the user signs out (with "Esci" or in another tab): the trips are
 * cleared from memory and the app returns to the login page. (Firestore's offline cache
 * stays on the device: see the README.)
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private started = false;

  /** Called once at startup (see app.config.ts). */
  start(): void {
    if (this.started) {
      return;
    }
    this.started = true;
    const stop = this.auth.onSignedOut(() => this.onSignedOut());
    this.destroyRef.onDestroy(stop);
  }

  private async onSignedOut(): Promise<void> {
    // Loaded on demand: keeps the store (and the trip rules) out of the initial bundle.
    // The chunk is already loaded whenever there are trips to forget.
    const { TripStore } = await import('../state/trip.store');
    this.injector.get(TripStore).reset();
    await this.router.navigate(['/', LOGIN_PATH]);
  }
}
