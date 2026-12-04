import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { SwUpdate, type VersionEvent } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { APP_UPDATE_LABELS } from '../../shared/labels.constants';
import { AppUpdateService } from './app-update.service';
import { RELOAD_PAGE } from './reload-page.token';

const VERSION = { hash: 'abc', appData: {} };

describe('AppUpdateService', () => {
  let versionUpdates: Subject<VersionEvent>;
  let reloadPage: ReturnType<typeof vi.fn>;

  function setup(isEnabled = true): AppUpdateService {
    versionUpdates = new Subject<VersionEvent>();
    reloadPage = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        { provide: SwUpdate, useValue: { isEnabled, versionUpdates } },
        { provide: RELOAD_PAGE, useValue: reloadPage },
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      ],
    });
    return TestBed.inject(AppUpdateService);
  }

  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((el) => el.remove()));

  const snackBar = () => document.querySelector<HTMLElement>('mat-snack-bar-container');
  /** Lets the lazy snack bar import resolve and the overlay render. */
  const settle = async () => {
    for (let i = 0; i < 5; i++) {
      await new Promise((resolve) => setTimeout(resolve, 10));
      TestBed.tick();
    }
  };

  it('shows "Nuova versione disponibile" once a new version is ready, and reloads on "Aggiorna"', async () => {
    setup().start();

    versionUpdates.next({ type: 'VERSION_DETECTED', version: VERSION });
    await settle();
    expect(snackBar()).toBeNull();

    versionUpdates.next({ type: 'VERSION_READY', currentVersion: VERSION, latestVersion: VERSION });
    await vi.waitFor(() => expect(snackBar()).not.toBeNull());
    await settle();

    expect(snackBar()!.textContent).toContain(APP_UPDATE_LABELS.available);
    const action = [...snackBar()!.querySelectorAll('button')].find((b) =>
      b.textContent?.includes(APP_UPDATE_LABELS.reload),
    );
    expect(reloadPage).not.toHaveBeenCalled();
    action!.click();
    expect(reloadPage).toHaveBeenCalledTimes(1);
  });

  it('ignores failed installations', async () => {
    setup().start();
    versionUpdates.next({ type: 'VERSION_INSTALLATION_FAILED', version: VERSION, error: 'x' });
    await settle();
    expect(snackBar()).toBeNull();
  });

  it('does nothing when the service worker is disabled', async () => {
    const service = setup(false);
    service.start();
    expect(versionUpdates.observed).toBe(false);
  });

  it('subscribes only once when started twice', () => {
    const service = setup();
    service.start();
    service.start();
    expect(versionUpdates.observers).toHaveLength(1);
  });
});
