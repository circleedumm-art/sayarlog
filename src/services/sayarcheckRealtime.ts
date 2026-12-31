import {
  collection,
  onSnapshot,
  query,
  where,
  type Unsubscribe,
} from 'firebase/firestore'
import { getFirebase } from '../lib/firebase'
import type { SayarCheckSubmission, SayarCheckTest } from '../types'
import {
  dedupeSayarCheckSubmissions,
  normalizeSayarCheckSubmission,
  normalizeSayarCheckTest,
} from './sayarcheckBridge'

export type SayarCheckUnsubscribe = Unsubscribe

export type SayarCheckErrorHandler = (error: unknown) => void

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function docData(id: string, data: unknown): Record<string, unknown> {
  const record =
    data && typeof data === 'object' && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : {}
  return { ...record, id }
}

function resolveReader(ownerId: string): {
  db: NonNullable<ReturnType<typeof getFirebase>>['db']
  ownerId: string
} | null {
  const fb = getFirebase()
  if (!fb) return null
  const explicit = asString(ownerId)
  const uid = fb.auth.currentUser?.uid?.trim() ?? ''
  const effectiveOwnerId = explicit || uid
  if (!effectiveOwnerId) return null
  return { db: fb.db, ownerId: effectiveOwnerId }
}

function reportError(error: unknown, onError?: SayarCheckErrorHandler): void {
  if (onError) {
    onError(error)
    return
  }
  console.warn('SayarLog: SayarCheck live listener failed.', error)
}

/**
 * Real-time listener for the signed-in teacher's SayarCheck `tests` documents.
 * Emits normalized tests sorted by most recently updated.
 */
export function subscribeSayarCheckTests(
  ownerId: string,
  onChange: (tests: SayarCheckTest[]) => void,
  onError?: SayarCheckErrorHandler,
): SayarCheckUnsubscribe {
  const reader = resolveReader(ownerId)
  if (!reader) {
    onChange([])
    return () => {}
  }

  const testsQuery = query(
    collection(reader.db, 'tests'),
    where('ownerId', '==', reader.ownerId),
  )

  return onSnapshot(
    testsQuery,
    (snapshot) => {
      const tests = snapshot.docs
        .map((docSnap) =>
          normalizeSayarCheckTest(docData(docSnap.id, docSnap.data())),
        )
        .filter((test): test is SayarCheckTest => test !== null)
        .sort((a, b) =>
          (b.updatedAt ?? b.createdAt ?? '').localeCompare(
            a.updatedAt ?? a.createdAt ?? '',
          ),
        )
      onChange(tests)
    },
    (error) => reportError(error, onError),
  )
}

/**
 * Real-time listener for the signed-in teacher's SayarCheck `submissions`.
 * Test metadata is joined in real time so every normalized submission carries
 * its exam title/share code/mode, and duplicates are removed by
 * `source: sayarcheck:${examId}` + `submittedAt`.
 */
export function subscribeSayarCheckSubmissions(
  ownerId: string,
  onChange: (submissions: SayarCheckSubmission[]) => void,
  onError?: SayarCheckErrorHandler,
): SayarCheckUnsubscribe {
  const reader = resolveReader(ownerId)
  if (!reader) {
    onChange([])
    return () => {}
  }

  const testsQuery = query(
    collection(reader.db, 'tests'),
    where('ownerId', '==', reader.ownerId),
  )
  const submissionsQuery = query(
    collection(reader.db, 'submissions'),
    where('ownerId', '==', reader.ownerId),
  )

  let testsById = new Map<string, SayarCheckTest>()
  let rawSubmissions: Record<string, unknown>[] = []
  let submissionsLoaded = false
  let cancelled = false

  const emit = () => {
    if (cancelled || !submissionsLoaded) return
    const normalized = rawSubmissions
      .map((record) => {
        const testId = asString(record.testId) || asString(record.examId)
        const test = testId ? testsById.get(testId) ?? null : null
        return normalizeSayarCheckSubmission(record, test)
      })
      .filter(
        (submission): submission is SayarCheckSubmission => submission !== null,
      )
    const sorted = dedupeSayarCheckSubmissions(normalized).sort((a, b) =>
      b.submittedAt.localeCompare(a.submittedAt),
    )
    onChange(sorted)
  }

  const unsubscribeTests = onSnapshot(
    testsQuery,
    (snapshot) => {
      const next = new Map<string, SayarCheckTest>()
      snapshot.docs.forEach((docSnap) => {
        const test = normalizeSayarCheckTest(
          docData(docSnap.id, docSnap.data()),
        )
        if (test) next.set(test.id, test)
      })
      testsById = next
      emit()
    },
    (error) => reportError(error, onError),
  )

  const unsubscribeSubmissions = onSnapshot(
    submissionsQuery,
    (snapshot) => {
      rawSubmissions = snapshot.docs.map((docSnap) =>
        docData(docSnap.id, docSnap.data()),
      )
      submissionsLoaded = true
      emit()
    },
    (error) => reportError(error, onError),
  )

  return () => {
    cancelled = true
    unsubscribeTests()
    unsubscribeSubmissions()
  }
}

export {
  buildSayarCheckMergePlans,
  dedupeSayarCheckSubmissions,
  hasImportedSubmission,
  normalizeSayarCheckSubmission,
  normalizeSayarCheckTest,
  sayarCheckDedupeKey,
  sayarCheckSourceSubmittedKey,
} from './sayarcheckBridge'
