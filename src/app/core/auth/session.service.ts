import { DestroyRef, inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { LOGIN_PATH } from './auth.guard';
import { AuthService } from './auth.service';

/**
 * What happens when the user signs out (with "Esci" or in another tab): the app returns
 * to the login page.
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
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

  private onSignedOut(): void {
    void this.router.navigate(['/', LOGIN_PATH]);
  }
}
