import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  runTransaction,
  where,
  type Unsubscribe,
} from 'firebase/firestore'
import { getFirebase } from '../lib/firebase'
import {
  applyFirstAttemptUpdate,
  normalizeExamAssignment,
  type FirstAttemptUpdate,
} from '../lib/examAssignments'
import type { ExamAssignment } from '../types'

export { extractShareCodeOrTestId } from '../lib/examAssignments'

export type ExamAssignmentUnsubscribe = Unsubscribe
export type ExamAssignmentErrorHandler = (error: unknown) => void

export interface CreateExamAssignmentInput {
  studentId: string
  studentCode: string
  sessionId: string
  testId: string
  shareCode: string
  title: string
}

function clean(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function reportError(error: unknown, onError?: ExamAssignmentErrorHandler): void {
  if (onError) {
    onError(error)
    return
  }
  console.warn('SayarLog: exam assignment listener failed.', error)
}

function signedInFirestore() {
  const fb = getFirebase()
  if (!fb) throw new Error('Firebase is not configured.')
  const uid = fb.auth.currentUser?.uid?.trim() ?? ''
  if (!uid) throw new Error('Sign in to manage linked exams.')
  return { db: fb.db, uid }
}

/**
 * Live assignments for the signed-in teacher. Filtering by ownerId here means
 * the client never depends on assignments from another account; the form then
 * narrows this small set to its active student and session.
 */
export function subscribeExamAssignments(
  ownerId: string,
  onChange: (assignments: ExamAssignment[]) => void,
  onError?: ExamAssignmentErrorHandler,
): ExamAssignmentUnsubscribe {
  const fb = getFirebase()
  if (!fb) {
    onChange([])
    return () => {}
  }
  const uid = clean(ownerId) || fb.auth.currentUser?.uid?.trim() || ''
  if (!uid) {
    onChange([])
    return () => {}
  }

  const assignmentsQuery = query(
    collection(fb.db, 'examAssignments'),
    where('ownerId', '==', uid),
  )
  return onSnapshot(
    assignmentsQuery,
    (snapshot) => {
      const assignments = snapshot.docs
        .map((docSnap) =>
          normalizeExamAssignment(docSnap.id, docSnap.data()),
        )
        .filter((assignment): assignment is ExamAssignment => assignment !== null)
        .sort((a, b) =>
          (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt),
        )
      onChange(assignments)
    },
    (error) => reportError(error, onError),
  )
}

/** Creates the pending link between one SayarLog session and a SayarCheck test. */
export async function createExamAssignment(
  input: CreateExamAssignmentInput,
): Promise<ExamAssignment> {
  const { db, uid } = signedInFirestore()
  const studentId = clean(input.studentId)
  const studentCode = clean(input.studentCode)
  const sessionId = clean(input.sessionId)
  const testId = clean(input.testId)
  const shareCode = clean(input.shareCode)
  const title = clean(input.title)
  if (!studentId || !studentCode || !sessionId || !testId || !shareCode) {
    throw new Error('This exam link is missing student, session or test details.')
  }

  const now = new Date().toISOString()
  const record = {
    ownerId: uid,
    studentId,
    studentCode,
    sessionId,
    testId,
    shareCode,
    title,
    firstAttemptId: null,
    score: null,
    maxScore: null,
    percentage: null,
    status: 'pending' as const,
    createdAt: now,
    updatedAt: now,
  }
  const ref = await addDoc(collection(db, 'examAssignments'), record)
  return { id: ref.id, ...record }
}

/** Removes only the assignment link; the test, results and session stay intact. */
export async function unlinkExamAssignment(assignmentId: string): Promise<void> {
  const { db } = signedInFirestore()
  const id = clean(assignmentId)
  if (!id) throw new Error('This exam link no longer exists.')
  await deleteDoc(doc(db, 'examAssignments', id))
}

/**
 * Safely records or updates the first attempt. Retake ids are ignored, and a
 * Firestore transaction prevents a retake from racing a first-attempt update.
 */
export async function recordFirstAttempt(
  assignmentId: string,
  update: FirstAttemptUpdate,
): Promise<ExamAssignment> {
  const { db } = signedInFirestore()
  const id = clean(assignmentId)
  if (!id) throw new Error('This exam link no longer exists.')

  return runTransaction(db, async (transaction) => {
    const ref = doc(db, 'examAssignments', id)
    const snapshot = await transaction.get(ref)
    if (!snapshot.exists()) throw new Error('This exam link no longer exists.')
    const current = normalizeExamAssignment(snapshot.id, snapshot.data())
    if (!current) throw new Error('This exam link is incomplete.')

    const result = applyFirstAttemptUpdate(current, {
      ...update,
      updatedAt: update.updatedAt || new Date().toISOString(),
    })
    if (!result.applied) return current

    const next = result.assignment
    const patch: Record<string, unknown> = {
      firstAttemptId: next.firstAttemptId,
      status: next.status,
      updatedAt: next.updatedAt,
    }
    if (next.score !== current.score) patch.score = next.score
    if (next.maxScore !== current.maxScore) patch.maxScore = next.maxScore
    if (next.percentage !== current.percentage) patch.percentage = next.percentage
    transaction.update(ref, patch)
    return next
  })
}
