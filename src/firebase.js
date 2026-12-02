import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import {
  initializeFirestore,
  connectFirestoreEmulator,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { APP_CHECK_SITE_KEY, firebaseConfig } from './firebase.config.js';

const useEmulator = import.meta.env.VITE_USE_EMULATOR === 'true';

export const isConfigured = useEmulator || !firebaseConfig.apiKey.startsWith('YOUR_');

let app = null;
let auth = null;
let db = null;

if (isConfigured) {
  app = initializeApp(
    useEmulator ? { apiKey: 'demo', projectId: 'demo-many-hands', appId: 'demo' } : firebaseConfig,
  );
  // App Check proves requests come from this site. Firebase AI Logic (AI search) requires it.
  if (!useEmulator && APP_CHECK_SITE_KEY) {
    // On localhost, print a debug token to the console instead (register it under App Check > Manage debug tokens).
    if (import.meta.env.DEV) self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
    initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(APP_CHECK_SITE_KEY), isTokenAutoRefreshEnabled: true });
  }
  auth = getAuth(app);
  // Keeps the last-seen data on the device so the app still shows it when offline.
  db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
  if (useEmulator) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
}

export { app, auth, db };
