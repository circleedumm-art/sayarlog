import { getApps, initializeApp, type FirebaseApp } from 'firebase/app'
import {
  deleteUser,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from 'firebase/auth'
import {
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore'

const firebaseEnv =
  (import.meta.env as Record<string, string | undefined> | undefined) ?? {}

const envValues = {
  VITE_FIREBASE_API_KEY: firebaseEnv.VITE_FIREBASE_API_KEY,
  VITE_FIREBASE_AUTH_DOMAIN: firebaseEnv.VITE_FIREBASE_AUTH_DOMAIN,
  VITE_FIREBASE_PROJECT_ID: firebaseEnv.VITE_FIREBASE_PROJECT_ID,
  VITE_FIREBASE_STORAGE_BUCKET: firebaseEnv.VITE_FIREBASE_STORAGE_BUCKET,
  VITE_FIREBASE_MESSAGING_SENDER_ID: firebaseEnv.VITE_FIREBASE_MESSAGING_SENDER_ID,
  VITE_FIREBASE_APP_ID: firebaseEnv.VITE_FIREBASE_APP_ID,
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
      message: 'This sign-in method is disabled for this Firebase project.',
      hint: 'Enable Firebase Console → Authentication → Sign-in method → Email/Password and Google, then try again.',
    }
  }

  if (code === 'auth/email-already-in-use') {
    return {
      code,
      message: 'An account already exists with this email address.',
      hint: 'Switch to Log in and enter your password, or use a different email to sign up.',
    }
  }

  if (code === 'auth/weak-password') {
    return {
      code,
      message: 'That password is too weak.',
      hint: 'Use at least 6 characters for your password and try again.',
    }
  }

  if (code === 'auth/invalid-email') {
    return {
      code,
      message: 'Enter a valid email address.',
      hint: 'Check the email spelling (for example, you@example.com) and try again.',
    }
  }

  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return {
      code,
      message: 'Email or password is incorrect.',
      hint: 'Check both fields and try again, or switch to Sign up if this is your first time.',
    }
  }

  if (code === 'auth/requires-recent-login') {
    return {
      code,
      message: 'Please sign in again before deleting your account.',
      hint: 'Log out, log back in, and then retry Delete account. Recent sign-in is required by Firebase Auth for this action.',
    }
  }

  if (code === 'auth/user-disabled') {
    return {
      code,
      message: 'This account has been disabled.',
      hint: 'Contact the Firebase project owner to restore access.',
    }
  }

  if (code === 'auth/popup-blocked') {
    return {
      code,
      message: 'Your browser blocked the Google sign-in pop-up.',
      hint: 'Allow pop-ups for this site, or open SayarLog in a new tab and try Google sign-in again.',
    }
  }

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return {
      code,
      message: 'Google sign-in was closed before it finished.',
      hint: 'Tap Continue with Google again when you are ready.',
    }
  }

  if (code === 'auth/account-exists-with-different-credential') {
    return {
      code,
      message: 'This email already uses a different sign-in method.',
      hint: 'Log in with the original method (for example Email & password), then link Google from your account.',
    }
  }

  if (
    code === 'auth/network-request-failed' ||
    code === 'unavailable' ||
    code === 'firestore/unavailable'
  ) {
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
      hint: 'Wait a moment, then try again. Your on-device notebook stays available meanwhile.',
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

function firebaseNotConfiguredError(): Error & { code: string } {
  const error = new Error('Firebase is not configured.') as Error & { code: string }
  error.code = 'config/missing-env'
  return error
}

function logFirebaseAuthError(action: string, error: unknown): FirebaseDiagnostic {
  const issue = diagnoseFirebaseError(error)
  console.error(
    `SayarLog: Firebase ${action} failed [${issue.code}]: ${issue.message}${issue.hint ? ` — ${issue.hint}` : ''}`,
    error,
  )
  return issue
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

export async function signUpWithEmail(email: string, password: string): Promise<User> {
  try {
    const fb = getFirebase()
    if (!fb) throw firebaseNotConfiguredError()
    const credential = await createUserWithEmailAndPassword(fb.auth, email, password)
    if (!credential.user) throw new Error('Could not create the account.')
    return credential.user
  } catch (error) {
    logFirebaseAuthError('email sign-up', error)
    throw error
  }
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  try {
    const fb = getFirebase()
    if (!fb) throw firebaseNotConfiguredError()
    const credential = await signInWithEmailAndPassword(fb.auth, email, password)
    if (!credential.user) throw new Error('Could not sign in.')
    return credential.user
  } catch (error) {
    logFirebaseAuthError('email sign-in', error)
    throw error
  }
}

export async function signInWithGoogle(): Promise<User> {
  try {
    const fb = getFirebase()
    if (!fb) throw firebaseNotConfiguredError()
    const provider = new GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' })
    const credential = await signInWithPopup(fb.auth, provider)
    if (!credential.user) throw new Error('Could not sign in with Google.')
    return credential.user
  } catch (error) {
    logFirebaseAuthError('Google sign-in', error)
    throw error
  }
}

export async function signOutCloud(): Promise<void> {
  try {
    const fb = getFirebase()
    if (!fb) return
    await signOut(fb.auth)
  } catch (error) {
    logFirebaseAuthError('sign-out', error)
    throw error
  }
}

export async function deleteCloudAccount(): Promise<void> {
  try {
    const fb = getFirebase()
    const user = fb?.auth.currentUser
    if (!user) throw new Error('Not signed in.')
    await deleteUser(user)
  } catch (error) {
    logFirebaseAuthError('account deletion', error)
    throw error
  }
}

export async function updateCloudAuthProfile(
  displayName: string,
  photoURL?: string | null,
): Promise<void> {
  try {
    const fb = getFirebase()
    const user = fb?.auth.currentUser
    if (!user) return
    await updateProfile(user, {
      displayName,
      photoURL: photoURL && photoURL.trim() ? photoURL.trim() : null,
    })
  } catch (error) {
    logFirebaseAuthError('profile update', error)
    throw error
  }
}
