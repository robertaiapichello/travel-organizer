import { registerLocaleData } from '@angular/common';
import localeIt from '@angular/common/locales/it';
import {
  type ApplicationConfig,
  DEFAULT_CURRENCY_CODE,
  inject,
  isDevMode,
  LOCALE_ID,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { MAT_ICON_DEFAULT_OPTIONS } from '@angular/material/icon';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { routes } from './app.routes';
import { provideFirebaseApp } from './core/firebase/firebase-app.config';
import { LocalTripRepository } from './core/data/local-trip.repository';
import { TRIP_REPOSITORY } from './core/data/trip.repository';
import { AppUpdateService } from './core/pwa/app-update.service';

registerLocaleData(localeIt);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    { provide: LOCALE_ID, useValue: 'it' },
    { provide: DEFAULT_CURRENCY_CODE, useValue: 'EUR' },
    // index.html loads the Material Symbols font, not the legacy Material Icons one.
    { provide: MAT_ICON_DEFAULT_OPTIONS, useValue: { fontSet: 'material-symbols-outlined' } },
    provideFirebaseApp(),
    // Swap this provider (e.g. for a Firestore implementation) to change persistence.
    { provide: TRIP_REPOSITORY, useClass: LocalTripRepository },
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
    // "Nuova versione disponibile" snack bar when the service worker has a new version.
    provideAppInitializer(() => inject(AppUpdateService).start()),
  ],
};
