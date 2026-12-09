import type { FirebaseOptions } from 'firebase/app';

/**
 * Firebase web app configuration (Firebase console → Project settings → General → Your
 * apps → SDK setup and configuration → Config).
 *
 * TODO: replace the placeholder values below with the config of your own Firebase web
 * app. These values are public by design: they identify the project, they are not
 * secrets. Access to the data is protected by the Firestore security rules
 * (firestore.rules) and by Firebase Authentication, not by hiding this object.
 *
 * With the placeholders the app builds and starts, but signing in fails.
 */
export const FIREBASE_WEB_CONFIG: FirebaseOptions = {
  apiKey: 'AIzaSyAcMHOb1pJvWVspS6v1Djj6iX2sIm0cvtw',
  authDomain: 'travel-organizer-48878.firebaseapp.com',
  projectId: 'travel-organizer-48878',
  storageBucket: 'travel-organizer-48878.firebasestorage.app',
  messagingSenderId: '755133911907',
  appId: '1:755133911907:web:3500dfb4b58bafa70df956',
};

/** False while FIREBASE_WEB_CONFIG still holds the placeholder values. */
export function isFirebaseConfigured(config: FirebaseOptions = FIREBASE_WEB_CONFIG): boolean {
  return !Object.values(config).some(
    (value) => typeof value === 'string' && value.includes('REPLACE_WITH_YOUR_'),
  );
}
