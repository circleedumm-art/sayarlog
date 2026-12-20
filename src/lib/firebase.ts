import { getApps, initializeApp, type FirebaseApp } from 'firebase/app'
import { getAuth, signInAnonymously, type Auth, type User } from 'firebase/auth'
import {
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore'

/**
 * Firebase is configured entirely through Vite environment variables.
 * Copy `.env.example` to `.env.local` and fill in the values from the
 * Firebase console (Project settings → General → Your apps).
 */
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

export const hasFirebaseConfig = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId,
)

export interface FirebaseServices {
  app: FirebaseApp
  auth: Auth
  db: Firestore
}

let services: FirebaseServices | null = null

/**
 * Lazily initialise Firebase. Firestore is created with persistent local
 * cache enabled so reads and writes keep working offline and are synced
 * back when the device reconnects (multi-tab safe).
 */
export function getFirebase(): FirebaseServices | null {
  if (!hasFirebaseConfig) return null
  if (services) return services

  const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig)
  const auth = getAuth(app)

  let db: Firestore
  try {
    db = initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    })
  } catch (error) {
    // Private browsing or blocked IndexedDB — keep the app usable in-memory.
    console.warn('SayarLog: Firestore offline persistence unavailable, using memory cache.', error)
    db = initializeFirestore(app, { localCache: memoryLocalCache() })
  }

  services = { app, auth, db }
  return services
}

let pendingSignIn: Promise<User> | null = null

/**
 * Ensure there is a signed-in user. Accounts are anonymous by default so
 * the notebook opens straight away; enable the Anonymous provider in
 * Firebase Authentication. An existing session (e.g. a linked account)
 * is reused as-is. Concurrent calls share one sign-in attempt.
 */
export async function ensureSignedIn(
  fb: FirebaseServices | null = getFirebase(),
): Promise<User> {
  if (!fb) throw new Error('Firebase is not configured.')
  if (fb.auth.currentUser) return fb.auth.currentUser

  if (!pendingSignIn) {
    pendingSignIn = signInAnonymously(fb.auth)
      .then((credential) => {
        if (!credential.user) throw new Error('Could not start a guest session.')
        return credential.user
      })
      .finally(() => {
        pendingSignIn = null
      })
  }
  return pendingSignIn
}

