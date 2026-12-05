import { InjectionToken } from '@angular/core';
import type { FirebaseApp } from 'firebase/app';

/**
 * The initialised Firebase app. Deliberately has no default factory: only
 * provideFirebaseApp() (app.config.ts) creates one, so a unit test can never initialise
 * real Firebase by accident: injecting it without a provider fails.
 */
export const FIREBASE_APP = new InjectionToken<FirebaseApp>('FIREBASE_APP');
