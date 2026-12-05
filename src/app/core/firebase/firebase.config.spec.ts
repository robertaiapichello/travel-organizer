import { FIREBASE_WEB_CONFIG, isFirebaseConfigured } from './firebase.config';

describe('Firebase web config', () => {
  it('detects the placeholder values', () => {
    expect(
      isFirebaseConfigured({ ...FIREBASE_WEB_CONFIG, apiKey: 'REPLACE_WITH_YOUR_API_KEY' }),
    ).toBe(false);
  });

  it('accepts a filled-in config', () => {
    expect(
      isFirebaseConfigured({
        apiKey: 'AIzaSyExample',
        authDomain: 'demo.firebaseapp.com',
        projectId: 'demo',
        storageBucket: 'demo.firebasestorage.app',
        messagingSenderId: '123',
        appId: '1:123:web:abc',
      }),
    ).toBe(true);
  });
});
