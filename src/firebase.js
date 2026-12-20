import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { handleFirestoreError, OperationType } from './lib/firestoreErrors';

/**
 * Runtime bootstrapped admin email (must also match firestore.rules).
 * Only verified Google accounts with this email receive initial 'admin' role.
 */
export const BOOTSTRAPPED_ADMIN_EMAIL = 'verifiedride355@gmail.com';

const REQUIRED_ENV_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
];

export const missingFirebaseEnvVars = REQUIRED_ENV_KEYS.filter((key) => {
  const value = import.meta.env[key];
  return typeof value !== 'string' || value.trim().length === 0;
});

export const isFirebaseConfigured = missingFirebaseEnvVars.length === 0;

const firebaseConfig = isFirebaseConfigured
  ? {
      apiKey: String(import.meta.env.VITE_FIREBASE_API_KEY).trim(),
      authDomain: String(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN).trim(),
      projectId: String(import.meta.env.VITE_FIREBASE_PROJECT_ID).trim(),
      storageBucket: String(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET).trim(),
      messagingSenderId: String(
        import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID
      ).trim(),
      appId: String(import.meta.env.VITE_FIREBASE_APP_ID).trim(),
    }
  : null;

const rawDatabaseId = String(
  import.meta.env.VITE_FIREBASE_DATABASE_ID ?? '(default)'
).trim();

// Firestore's default database ID requires parentheses: "(default)", not "default".
const firestoreDatabaseId =
  !rawDatabaseId || rawDatabaseId === 'default' || rawDatabaseId === '(default)'
    ? '(default)'
    : rawDatabaseId;

const app = firebaseConfig
  ? getApps().length > 0
    ? getApp()
    : initializeApp(firebaseConfig)
  : null;

export const auth = app ? getAuth(app) : null;

export const db = app
  ? (() => {
      try {
        return initializeFirestore(
          app,
          { experimentalAutoDetectLongPolling: true },
          firestoreDatabaseId
        );
      } catch {
        return getFirestore(app, firestoreDatabaseId);
      }
    })()
  : null;

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

/**
 * Verify Firestore connectivity at startup without throwing unhandled errors.
 */
export async function testConnection() {
  if (!db) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      try {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (retryError) {
        if (
          retryError instanceof Error &&
          retryError.message.includes('the client is offline')
        ) {
          console.error('Please check your Firebase configuration.');
        }
      }
    }
  }
}

if (isFirebaseConfigured) {
  testConnection();
}

function clampText(value, maxLen, fallback = '') {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return (trimmed || fallback).slice(0, maxLen);
}

/**
 * Fetches the authenticated user's profile from Firestore `users/{uid}`.
 */
export async function getUserProfile(uid) {
  if (!db) return null;
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? snap.data() : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

const inFlightSyncs = new Map();

/**
 * Creates or updates the signed-in user's profile document in `users/{uid}`:
 * { uid, name, email, phone, photoURL, role, createdAt, updatedAt }
 */
export async function syncUserProfile(firebaseUser, defaultRole = 'user') {
  if (!db) return null;
  const uid = firebaseUser.uid;
  if (inFlightSyncs.has(uid)) {
    return inFlightSyncs.get(uid);
  }

  const runSync = async () => {
    const path = `users/${uid}`;
    const userRef = doc(db, 'users', uid);

    const safeName = clampText(
      firebaseUser.displayName,
      120,
      firebaseUser.email?.split('@')[0] || 'Narail Rider'
    );
    const safeEmail = clampText(firebaseUser.email, 254, '');
    const safePhotoURL = clampText(firebaseUser.photoURL, 512, '');

    const isBootstrappedAdmin =
      firebaseUser.emailVerified === true &&
      safeEmail.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

    const initialRole = isBootstrappedAdmin
      ? 'admin'
      : defaultRole === 'driver'
      ? 'driver'
      : 'user';

    try {
      const existingSnap = await getDoc(userRef);

      if (!existingSnap.exists()) {
        const payload = {
          uid,
          name: safeName,
          email: safeEmail,
          phone: '',
          photoURL: safePhotoURL,
          role: initialRole,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(userRef, payload);
        const createdSnap = await getDoc(userRef);
        return createdSnap.exists() ? createdSnap.data() : payload;
      }

      const current = existingSnap.data();
      const existingName = current.name || current.displayName || safeName;
      const existingPhone = typeof current.phone === 'string' ? current.phone : '';
      const existingRole =
        current.role === 'user' ||
        current.role === 'driver' ||
        current.role === 'admin'
          ? current.role
          : 'user';
      const nextRole =
        existingRole === 'user' && defaultRole === 'driver'
          ? 'driver'
          : existingRole;

      const needsMigrationOrRefresh =
        !current.name ||
        typeof current.phone !== 'string' ||
        current.name !== safeName ||
        current.photoURL !== safePhotoURL ||
        nextRole !== existingRole;

      if (needsMigrationOrRefresh) {
        await setDoc(
          userRef,
          {
            uid,
            name: safeName || existingName,
            email: current.email || safeEmail,
            phone: existingPhone,
            photoURL: safePhotoURL,
            role: nextRole,
            createdAt: current.createdAt || serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          { merge: false }
        );
        const updatedSnap = await getDoc(userRef);
        return updatedSnap.exists() ? updatedSnap.data() : current;
      }

      return current;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const promise = runSync().finally(() => {
    inFlightSyncs.delete(uid);
  });
  inFlightSyncs.set(uid, promise);
  return promise;
}

/**
 * Updates user's contact phone number in `users/{uid}`.
 */
export async function updateUserPhone(uid, phone) {
  if (!db) return;
  const safePhone = clampText(phone, 30, '');
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      phone: safePhone,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Signs in with Google popup and persists user record in Firestore `users` collection.
 */
export async function loginWithGoogle(defaultRole = 'user') {
  if (!auth) {
    throw new Error('Firebase is not configured.');
  }
  const result = await signInWithPopup(auth, googleProvider);
  const profile = await syncUserProfile(result.user, defaultRole);
  return { user: result.user, profile };
}

/**
 * Signs out the current user from Firebase Auth.
 */
export async function logoutUser() {
  if (!auth) return;
  await signOut(auth);
}

export default app;
