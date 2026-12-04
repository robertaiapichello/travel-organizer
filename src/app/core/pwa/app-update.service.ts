import { DestroyRef, inject, Injectable, Injector } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SwUpdate, type VersionEvent, type VersionReadyEvent } from '@angular/service-worker';
import { filter } from 'rxjs';
import { APP_UPDATE_LABELS } from '../../shared/labels.constants';
import { RELOAD_PAGE } from './reload-page.token';

const isVersionReady = (event: VersionEvent): event is VersionReadyEvent =>
  event.type === 'VERSION_READY';

/**
 * Tells the user when the service worker has downloaded a new version of the app
 * ("Nuova versione disponibile") and reloads the page on "Aggiorna", so the new
 * version is used. Without the service worker (dev server, unsupported browser) it
 * does nothing.
 */
@Injectable({ providedIn: 'root' })
export class AppUpdateService {
  private readonly swUpdate = inject(SwUpdate);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reloadPage = inject(RELOAD_PAGE);
  private started = false;

  /** Starts listening for new versions; called once at startup (see app.config.ts). */
  start(): void {
    if (this.started || !this.swUpdate.isEnabled) {
      return;
    }
    this.started = true;
    this.swUpdate.versionUpdates
      .pipe(filter(isVersionReady), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => void this.announce());
  }

  private async announce(): Promise<void> {
    // Loaded on demand: keeps the snack bar out of the initial bundle.
    const { MatSnackBar } = await import('@angular/material/snack-bar');
    // No duration: the message stays until the user reloads or the page is left.
    const snackBar = this.injector.get(MatSnackBar);
    snackBar
      .open(APP_UPDATE_LABELS.available, APP_UPDATE_LABELS.reload)
      .onAction()
      .subscribe(() => this.reloadPage());
  }
}
