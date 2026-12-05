import { isDevMode, type Provider } from '@angular/core';
import { initializeApp } from 'firebase/app';
import { FIREBASE_APP } from './firebase-app.token';
import { FIREBASE_WEB_CONFIG, isFirebaseConfigured } from './firebase.config';

/**
 * Provides FIREBASE_APP, initialised from FIREBASE_WEB_CONFIG on first use. Only the
 * app (app.config.ts) calls this; unit tests provide fakes of the services built on it.
 */
export function provideFirebaseApp(): Provider {
  return {
    provide: FIREBASE_APP,
    useFactory: () => {
      if (!isFirebaseConfigured() && isDevMode()) {
        console.warn(
          'Firebase is not configured: fill in src/app/core/firebase/firebase.config.ts',
        );
      }
      return initializeApp(FIREBASE_WEB_CONFIG);
    },
  };
}
