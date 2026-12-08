import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import { getFirestore, initializeFirestore, type Firestore } from 'firebase/firestore';
import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';

const firebaseConfig = {
  apiKey: 'AIzaSyAWZxEyDBFVKsL6a3mZ865VbFYt3Uwm5R4',
  authDomain: 'scannnnn-83d4a.firebaseapp.com',
  projectId: 'scannnnn-83d4a',
  storageBucket: 'scannnnn-83d4a.firebasestorage.app',
  messagingSenderId: '731922427280',
  appId: '1:731922427280:web:2db68f9d324343f5385715',
  measurementId: 'G-QMG0Q5W8QC',
};

let app: FirebaseApp | undefined;
let auth: Auth | undefined;
let db: Firestore | undefined;
let analyticsInstance: Analytics | undefined;

export function getFirebaseApp(): FirebaseApp {
  if (!app) {
    app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  }
  return app;
}

export function getFirebaseAuth(): Auth {
  if (!auth) {
    auth = getAuth(getFirebaseApp());
  }
  return auth;
}

export function getFirebaseDb(): Firestore {
  if (!db) {
    const databaseId = process.env.NEXT_PUBLIC_FIRESTORE_DATABASE_ID?.trim() || 'default';
    try {
      db = initializeFirestore(
        getFirebaseApp(),
        { experimentalAutoDetectLongPolling: true },
        databaseId
      );
    } catch {
      db = getFirestore(getFirebaseApp(), databaseId);
    }
  }
  return db;
}

export const googleProvider = new GoogleAuthProvider();

export async function initFirebaseAnalytics(): Promise<Analytics | null> {
  if (typeof window === 'undefined') return null;
  if (analyticsInstance) return analyticsInstance;
  const supported = await isSupported().catch(() => false);
  if (!supported) return null;
  analyticsInstance = getAnalytics(getFirebaseApp());
  return analyticsInstance;
}
