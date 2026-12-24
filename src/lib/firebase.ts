import { getApps, initializeApp, type FirebaseApp } from 'firebase/app'
import { getAuth, signInAnonymously, type Auth, type User } from 'firebase/auth'
import {
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore'

const envValues = {
  VITE_FIREBASE_API_KEY: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  VITE_FIREBASE_AUTH_DOMAIN: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  VITE_FIREBASE_PROJECT_ID: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  VITE_FIREBASE_STORAGE_BUCKET: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as
    | string
    | undefined,
  VITE_FIREBASE_MESSAGING_SENDER_ID: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as
    | string
    | undefined,
  VITE_FIREBASE_APP_ID: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
}

/** Env vars required before cloud sync can connect. */
export const REQUIRED_FIREBASE_ENV_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_APP_ID',
] as const

export const missingFirebaseEnvVars: string[] = REQUIRED_FIREBASE_ENV_KEYS.filter(
  (key) => !envValues[key] || !envValues[key]?.trim(),
)

/**
 * Firebase is configured entirely through Vite environment variables.
 * Copy `.env.example` to `.env.local` and fill in the values from the
 * Firebase console (Project settings → General → Your apps).
 */
const firebaseConfig = {
  apiKey: envValues.VITE_FIREBASE_API_KEY,
  authDomain: envValues.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: envValues.VITE_FIREBASE_PROJECT_ID,
  storageBucket: envValues.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: envValues.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: envValues.VITE_FIREBASE_APP_ID,
}

export const hasFirebaseConfig = missingFirebaseEnvVars.length === 0

export interface FirebaseServices {
  app: FirebaseApp
  auth: Auth
  db: Firestore
}

export interface FirebaseDiagnostic {
  code: string
  message: string
  hint: string
}

function errorCode(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code?: unknown }).code
    if (typeof code === 'string' && code.trim()) return code
  }
  return 'unknown'
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim()) return error.message
  if (typeof error === 'string' && error.trim()) return error
  return 'Firebase request failed.'
}

export function missingFirebaseConfigDiagnostic(): FirebaseDiagnostic {
  const missing = missingFirebaseEnvVars.join(', ')
  return {
    code: 'config/missing-env',
    message: missing
      ? `Missing Firebase environment variables: ${missing}.`
      : 'Firebase environment variables are missing from this build.',
    hint: 'Copy .env.example to .env.local (or add the VITE_FIREBASE_* variables in Vercel → Project Settings → Environment Variables), redeploy, then tap Sync now.',
  }
}

export function offlineDiagnostic(): FirebaseDiagnostic {
  return {
    code: 'network/offline',
    message: 'You are offline — cloud sync is paused.',
    hint: 'Your changes stay saved on this device and in the Firestore offline cache, then sync automatically when the connection returns.',
  }
}

/** Turn Firebase error codes into actionable teacher-friendly guidance. */
export function diagnoseFirebaseError(error: unknown): FirebaseDiagnostic {
  const code = errorCode(error)
  const rawMessage = errorMessage(error)
  const host =
    typeof window !== 'undefined' && window.location.hostname
      ? window.location.hostname
      : 'your deployed domain'

  if (code === 'config/missing-env') return missingFirebaseConfigDiagnostic()
  if (code === 'network/offline') return offlineDiagnostic()

  if (code === 'auth/unauthorized-domain') {
    return {
      code,
      message: 'This domain is not authorised for Firebase Authentication.',
      hint: `Add “${host}” in Firebase Console → Authentication → Settings → Authorized domains (include your Vercel preview domains if needed), then tap Sync now.`,
    }
  }

  if (code === 'auth/operation-not-allowed') {
    return {
      code,
      message: 'Anonymous sign-in is disabled for this Firebase project.',
      hint: 'Enable Firebase Console → Authentication → Sign-in method → Anonymous, then tap Sync now.',
    }
  }

  if (code === 'auth/network-request-failed' || code === 'unavailable' || code === 'firestore/unavailable') {
    return {
      code: 'auth/network-request-failed',
      message: 'Firebase cannot be reached right now.',
      hint: 'Check your internet connection. Local edits are kept and will sync automatically once you are back online.',
    }
  }

  if (
    code === 'auth/invalid-api-key' ||
    code.startsWith('auth/api-key-not-valid') ||
    code === 'auth/invalid-app-credential'
  ) {
    return {
      code,
      message: 'Firebase rejected the web API key.',
      hint: 'Check VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID and VITE_FIREBASE_APP_ID against Firebase Console → Project settings → Your apps, then redeploy.',
    }
  }

  if (code === 'permission-denied' || code === 'firestore/permission-denied') {
    return {
      code: 'permission-denied',
      message: 'Firestore rules rejected this request.',
      hint: 'Publish the repository’s firestore.rules (firebase deploy --only firestore:rules) and make sure Cloud Firestore is created in the same project.',
    }
  }

  if (code === 'auth/too-many-requests') {
    return {
      code,
      message: 'Firebase asked SayarLog to slow down sign-in attempts.',
      hint: 'Wait a moment, then tap Sync now. Your on-device notebook stays available meanwhile.',
    }
  }

  if (code === 'failed-precondition') {
    return {
      code,
      message: 'Firestore offline persistence could not start in this browser tab.',
      hint: 'Close other SayarLog tabs or private windows and reload. The app will use in-memory cache for this session if needed.',
    }
  }

  return {
    code,
    message: rawMessage,
    hint: 'Check your VITE_FIREBASE_* values and Firestore rules, then tap Sync now. Everything remains saved on this device until cloud sync recovers.',
  }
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
    // Private browsing / blocked IndexedDB or an already-initialised Firestore
    // instance (e.g. hot reload) — keep the app usable with a safe fallback.
    console.warn('SayarLog: Firestore persistent cache unavailable, using fallback cache.', error)
    try {
      db = initializeFirestore(app, { localCache: memoryLocalCache() })
    } catch (fallbackError) {
      console.warn(
        'SayarLog: Firestore was already initialised, reusing the existing instance.',
        fallbackError,
      )
      db = getFirestore(app)
    }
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

  // Wait for persisted auth state to restore before creating a new guest.
  if (typeof fb.auth.authStateReady === 'function') {
    await fb.auth.authStateReady()
    if (fb.auth.currentUser) return fb.auth.currentUser
  }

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
