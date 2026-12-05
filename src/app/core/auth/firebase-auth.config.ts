import { inject, type Provider } from '@angular/core';
import {
  browserLocalPersistence,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import { FIREBASE_APP } from '../firebase/firebase-app.token';
import { AUTH_SDK, type AuthSdk, type AuthUser } from './auth-sdk.token';

/** Binds AUTH_SDK to Firebase Authentication (email and password only). */
export function provideFirebaseAuth(): Provider {
  return { provide: AUTH_SDK, useFactory: () => firebaseAuthSdk() };
}

function firebaseAuthSdk(): AuthSdk {
  // initializeAuth instead of getAuth: no popup/redirect resolver (email and password
  // only), which keeps the startup bundle smaller. The session is kept in IndexedDB
  // (localStorage as fallback), so it survives reloads and is restored offline.
  const auth = initializeAuth(inject(FIREBASE_APP), {
    persistence: [indexedDBLocalPersistence, browserLocalPersistence],
  });
  // Password reset emails in Italian.
  auth.languageCode = 'it';

  const toAuthUser = (user: User): AuthUser => ({ uid: user.uid, email: user.email });

  return {
    onAuthStateChanged: (next) =>
      onAuthStateChanged(auth, (user) => next(user && toAuthUser(user))),
    signIn: async (email, password) =>
      toAuthUser((await signInWithEmailAndPassword(auth, email, password)).user),
    signOut: () => signOut(auth),
    sendPasswordResetEmail: (email) => sendPasswordResetEmail(auth, email),
  };
}
