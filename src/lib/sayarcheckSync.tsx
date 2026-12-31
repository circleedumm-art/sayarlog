import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  buildSayarCheckMergePlans,
  hasImportedSubmission,
  isSayarCheckEnabled,
  matchSubmissionsToStudents,
} from '../services/sayarcheckBridge'
import {
  subscribeSayarCheckSubmissions,
  subscribeSayarCheckTests,
} from '../services/sayarcheckRealtime'
import { subscribeExamAssignments } from '../services/examAssignments'
import type { ExamAssignment, SayarCheckSubmission, SayarCheckTest } from '../types'
import { usePreferences } from './preferences'
import { useData } from './store'

export interface SayarCheckLiveValue {
  /** True when a Firebase Auth account is signed in. */
  signedIn: boolean
  /** True when live auto-sync is on for the signed-in account. */
  autoSyncEnabled: boolean
  /** True when signed in and auto-sync is active without a listener error. */
  connected: boolean
  /** All normalized SayarCheck tests owned by the signed-in account. */
  tests: SayarCheckTest[]
  /** True once the live tests listener has emitted its first snapshot. */
  testsReady: boolean
  /** Live exam links owned by the signed-in account. */
  assignments: ExamAssignment[]
  /** True once the live assignments listener has emitted its first snapshot. */
  assignmentsReady: boolean
  /** Last assignment listener error, if any. */
  assignmentsError: string | null
  /** Only published tests — safe to assign to learners. */
  publishedTests: SayarCheckTest[]
  /** Normalized, deduped live submissions owned by the signed-in account. */
  submissions: SayarCheckSubmission[]
  /** Number of published SayarCheck tests found live. */
  publishedTestCount: number
  /** Number of live submissions already merged into matched learners. */
  syncedSubmissionCount: number
  /** Total live submissions returned by SayarCheck. */
  totalSubmissionCount: number
  /** True while listeners are refreshing. */
  syncing: boolean
  /** Last listener error, if any. */
  error: string | null
  /** Last time a live snapshot refreshed this session. */
  lastSyncedAt: string | null
  /** Reconnect live listeners and retry pending auto-merges. */
  refresh: () => void
}

const SayarCheckLiveContext = createContext<SayarCheckLiveValue | null>(null)

function errorText(error: unknown): string {
  if (error instanceof Error && error.message.trim()) return error.message
  return 'Could not read SayarCheck live data right now.'
}

/**
 * App-wide live SayarCheck bridge: subscribes to the signed-in teacher's
 * Firestore `tests` and `submissions`, then auto-merges new submissions into
 * each matched learner's `student.exams` so they appear in ExamTracker live.
 */
export function SayarCheckLiveProvider({ children }: { children: ReactNode }) {
  const { authUser, backend, cloudProfile, students, updateStudent } = useData()
  const { sayarCheck, setSayarCheckConfig, chime } = usePreferences()

  const uid = authUser?.uid ?? ''
  const signedIn = Boolean(uid)
  const autoSyncEnabled = signedIn && isSayarCheckEnabled(sayarCheck)

  const [tests, setTests] = useState<SayarCheckTest[]>([])
  const [submissions, setSubmissions] = useState<SayarCheckSubmission[]>([])
  const [assignments, setAssignments] = useState<ExamAssignment[]>([])
  const [refreshToken, setRefreshToken] = useState(0)
  const [testsReady, setTestsReady] = useState(false)
  const [submissionsReady, setSubmissionsReady] = useState(false)
  const [assignmentsReady, setAssignmentsReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [assignmentsError, setAssignmentsError] = useState<string | null>(null)
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null)
  const [mergeTick, setMergeTick] = useState(0)
  const mergingRef = useRef(false)
  const mountedRef = useRef(true)

  useEffect(
    () => () => {
      mountedRef.current = false
    },
    [],
  )

  // Signed-in default: auto-sync is on unless the teacher explicitly paused it.
  // Wait for the cloud profile so a paused choice from another device wins.
  useEffect(() => {
    if (!signedIn || backend !== 'cloud' || !cloudProfile) return
    if (cloudProfile.sayarCheck?.autoSync === false) return
    if (sayarCheck.autoSync === false) return
    if (isSayarCheckEnabled(sayarCheck)) return
    setSayarCheckConfig({ enabled: true, autoSync: true })
  }, [signedIn, backend, cloudProfile, sayarCheck, setSayarCheckConfig])

  // Live tests listener. Tests stay available for manual exam linking even
  // when automatic score syncing is paused; submissions and auto-merge remain
  // gated by autoSyncEnabled below.
  useEffect(() => {
    if (!signedIn || !uid) {
      setTests([])
      setTestsReady(false)
      return
    }
    let cancelled = false
    setTestsReady(false)
    const unsubscribe = subscribeSayarCheckTests(
      uid,
      (next) => {
        if (cancelled) return
        setTests(next)
        setTestsReady(true)
        setError(null)
        setLastSyncedAt(new Date().toISOString())
      },
      (listenerError) => {
        if (cancelled) return
        setTestsReady(true)
        setError(errorText(listenerError))
      },
    )
    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [signedIn, uid, refreshToken])

  // Live exam assignments listener.
  useEffect(() => {
    if (!signedIn || !uid) {
      setAssignments([])
      setAssignmentsReady(false)
      setAssignmentsError(null)
      return
    }
    let cancelled = false
    setAssignmentsReady(false)
    const unsubscribe = subscribeExamAssignments(
      uid,
      (next) => {
        if (cancelled) return
        setAssignments(next)
        setAssignmentsReady(true)
        setAssignmentsError(null)
      },
      (listenerError) => {
        if (cancelled) return
        setAssignmentsReady(true)
        setAssignmentsError(errorText(listenerError))
      },
    )
    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [signedIn, uid, refreshToken])

  // Live submissions listener.
  useEffect(() => {
    if (!autoSyncEnabled || !uid) {
      setSubmissions([])
      setSubmissionsReady(false)
      return
    }
    let cancelled = false
    setSubmissionsReady(false)
    const unsubscribe = subscribeSayarCheckSubmissions(
      uid,
      (next) => {
        if (cancelled) return
        setSubmissions(next)
        setSubmissionsReady(true)
        setError(null)
        setLastSyncedAt(new Date().toISOString())
      },
      (listenerError) => {
        if (cancelled) return
        setSubmissionsReady(true)
        setError(errorText(listenerError))
      },
    )
    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [autoSyncEnabled, uid, refreshToken])

  // Auto-merge new submissions into each matched learner's exams.
  useEffect(() => {
    if (!autoSyncEnabled || !uid || backend !== 'cloud') return
    if (mergingRef.current) return
    if (submissions.length === 0 || students.length === 0) return

    const plans = buildSayarCheckMergePlans(submissions, students)
    if (plans.length === 0) return

    mergingRef.current = true
    void (async () => {
      let added = 0
      try {
        for (const plan of plans) {
          await updateStudent(plan.student.id, { exams: plan.nextExams })
          added += plan.records.length
        }
        if (added > 0 && mountedRef.current) {
          setSayarCheckConfig({ lastImportedAt: new Date().toISOString() })
          chime('check')
        }
      } catch (mergeError) {
        console.warn(
          'SayarLog: could not auto-merge SayarCheck submissions.',
          mergeError,
        )
        if (mountedRef.current) {
          setError(
            'Could not save new SayarCheck scores. They will retry automatically.',
          )
        }
      } finally {
        mergingRef.current = false
        if (mountedRef.current) setMergeTick((tick) => tick + 1)
      }
    })()
  }, [
    autoSyncEnabled,
    uid,
    backend,
    submissions,
    students,
    updateStudent,
    setSayarCheckConfig,
    chime,
    mergeTick,
  ])

  const publishedTests = useMemo(
    () => tests.filter((test) => test.status === 'published'),
    [tests],
  )

  const syncedSubmissionCount = useMemo(() => {
    if (submissions.length === 0 || students.length === 0) return 0
    const { matched } = matchSubmissionsToStudents(submissions, students)
    const merged = new Set<string>()
    matched.forEach(({ submission, student }) => {
      if (hasImportedSubmission(student.exams, submission, student.id)) {
        merged.add(`${student.id}::${submission.examId}::${submission.submittedAt}`)
      }
    })
    return merged.size
  }, [submissions, students])

  const refresh = useCallback(() => {
    setError(null)
    setAssignmentsError(null)
    setTestsReady(false)
    setSubmissionsReady(false)
    setAssignmentsReady(false)
    setRefreshToken((token) => token + 1)
    setMergeTick((tick) => tick + 1)
  }, [])

  const syncing =
    autoSyncEnabled && (!testsReady || !submissionsReady)

  const value = useMemo<SayarCheckLiveValue>(
    () => ({
      signedIn,
      autoSyncEnabled,
      connected: autoSyncEnabled && !error,
      tests,
      testsReady,
      assignments,
      assignmentsReady,
      assignmentsError,
      publishedTests,
      submissions,
      publishedTestCount: publishedTests.length,
      syncedSubmissionCount,
      totalSubmissionCount: submissions.length,
      syncing,
      error,
      lastSyncedAt,
      refresh,
    }),
    [
      signedIn,
      autoSyncEnabled,
      error,
      tests,
      testsReady,
      assignments,
      assignmentsReady,
      assignmentsError,
      publishedTests,
      submissions,
      syncedSubmissionCount,
      syncing,
      lastSyncedAt,
      refresh,
    ],
  )

  return (
    <SayarCheckLiveContext.Provider value={value}>
      {children}
    </SayarCheckLiveContext.Provider>
  )
}

export function useSayarCheckLive(): SayarCheckLiveValue {
  const context = useContext(SayarCheckLiveContext)
  if (!context) {
    throw new Error('useSayarCheckLive must be used inside <SayarCheckLiveProvider>.')
  }
  return context
}
