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
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  getDocsFromServer,
  onSnapshot,
  runTransaction,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'
import {
  DEFAULT_SCHOOL_TAG,
  SKILLS,
  type ExamRecord,
  type HomeworkRecord,
  type NewSessionInput,
  type NewStudentInput,
  type School,
  type SessionLog,
  type Skill,
  type Student,
} from '../types'
import { createSeedData } from '../data/seed'
import {
  buildSkillPercentages,
  calculateOverallPercentage,
} from '../data/subskillChecklists'
import {
  diagnoseFirebaseError,
  ensureSignedIn,
  getFirebase,
  hasFirebaseConfig,
  missingFirebaseConfigDiagnostic,
  offlineDiagnostic,
  type FirebaseDiagnostic,
  type FirebaseServices,
} from './firebase'
import { migrateData, type MigratableData } from './migrate'
import { compact, newId, todayInputValue } from './utils'
import { isAttendanceOnly, sortSessionsDesc } from './progress'
import { mergeTimestampedItems, nextIsoTimestamp } from './syncMerge'

export const STORAGE_KEY = 'sayarlog:data:v1'
/** Local preference: only connect Firestore when the teacher opts in. */
export const CLOUD_OPT_IN_KEY = 'sayarlog:cloud-opt-in:v1'

function readCloudOptIn(): boolean {
  try {
    return window.localStorage.getItem(CLOUD_OPT_IN_KEY) === '1'
  } catch {
    return false
  }
}

function writeCloudOptIn(enabled: boolean): void {
  try {
    window.localStorage.setItem(CLOUD_OPT_IN_KEY, enabled ? '1' : '0')
  } catch {
    // Storage may be unavailable — the toggle still works for this session.
  }
}

/** Human-readable sync state shown in the header and /account. */
export type SyncStatus = 'signed-out' | 'syncing' | 'synced' | 'offline' | 'error'

export interface SyncNowResult {
  ok: boolean
  status: SyncStatus
  message: string
  hint?: string
}

export interface ExportBackupResult {
  ok: boolean
  message: string
}

/**
 * Firestore collection that stores schools. It keeps the legacy `groups`
 * name so existing cloud notebooks continue to load; records normalize to
 * `School` in `migrate.ts` and new writes use `schoolId`.
 */
export const SCHOOLS_COLLECTION = 'groups'

export type Backend = 'cloud' | 'local'
export type DataStatus = 'loading' | 'ready'

interface LocalData {
  schools: School[]
  students: Student[]
  sessions: SessionLog[]
}

function parseRawLocal(): Partial<Record<keyof MigratableData, unknown>> | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<Record<keyof MigratableData, unknown>> | null
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch (error) {
    console.warn('SayarLog: could not read raw saved device data.', error)
    return null
  }
}

function loadLocalData(): LocalData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Record<keyof MigratableData, unknown>> | null
      const rawSchools = Array.isArray(parsed?.schools)
        ? parsed.schools
        : Array.isArray(parsed?.groups)
          ? parsed.groups
          : null
      if (
        parsed &&
        rawSchools &&
        Array.isArray(parsed.students) &&
        Array.isArray(parsed.sessions)
      ) {
        // Migrate old records in memory without discarding any fields.
        return migrateData({
          schools: rawSchools,
          students: parsed.students,
          sessions: parsed.sessions,
        })
      }
    }
  } catch (error) {
    console.warn('SayarLog: could not read saved device data, loading sample data.', error)
  }
  return createSeedData()
}

export interface MigrationResult {
  schools: number
  students: number
  sessions: number
  legacyDetected: boolean
  at: string
}

/** Legacy browser key that used to hold Google Calendar links; cleared on reset. */
const LEGACY_CALENDAR_KEY = 'sayarlog:google-calendar:v1'

export interface ResetAllDataResult {
  /** True when local mode, or every Firestore collection was emptied successfully. */
  cloudSynced: boolean
  /** Firestore collections that could not be cleared (cloud mode only). */
  failedCollections: string[]
}

export interface DataContextValue {
  schools: School[]
  students: Student[]
  sessions: SessionLog[]
  status: DataStatus
  /** Where data is being read from and saved to right now */
  backend: Backend
  /** True when VITE_FIREBASE_* credentials are present in the build */
  cloudConfigured: boolean
  /** True when the teacher opted in to "Connect Firestore later" */
  cloudOptIn: boolean
  /** Turn the optional Firestore connection on or off (persisted locally) */
  setCloudOptIn: (enabled: boolean) => void
  /** Explicit sync state: signed-out · syncing · synced · offline · error */
  syncStatus: SyncStatus
  /** Actionable cloud/auth problem when sync is offline or errored */
  syncIssue: FirebaseDiagnostic | null
  /** Last successful Firestore server confirmation */
  lastSyncedAt: string | null
  /** Browser connectivity flag */
  online: boolean
  /** Verify auth/Firestore now and reconnect listeners if needed */
  syncNow: () => Promise<SyncNowResult>
  /** Download the full notebook as a JSON backup */
  exportBackup: () => ExportBackupResult
  /** Set when cloud sync was configured but unavailable, so the app fell back to device storage */
  notice: string | null
  dismissNotice: () => void
  addStudent: (input: NewStudentInput) => Promise<Student>
  updateStudent: (id: string, patch: Partial<Omit<Student, 'id'>>) => Promise<void>
  addSession: (input: NewSessionInput) => Promise<SessionLog>
  /** Remove one session from Firestore + state; resolves with the deleted record. */
  deleteSession: (id: string) => Promise<SessionLog | null>
  /** Put a deleted session back (same id) so undo is lossless. */
  restoreSession: (session: SessionLog) => Promise<void>
  addSchool: (input: Omit<School, 'id' | 'createdAt'>) => Promise<School>
  updateSchool: (id: string, patch: Partial<Omit<School, 'id'>>) => Promise<void>
  deleteSchool: (id: string) => Promise<void>
  /** Re-run the safe in-memory migration over stored records */
  runMigration: () => MigrationResult
  /** Restore the built-in sample dataset (does not delete unrelated records) */
  resetSampleData: () => Promise<void>
  /** Permanently clear schools, students, sessions, local cache and Firestore docs. */
  resetAllData: () => Promise<ResetAllDataResult>
}

const DataContext = createContext<DataContextValue | null>(null)

interface StudentWrite {
  payload: Record<string, unknown>
  localPatch: Record<string, unknown>
}

function withOwnerId(fb: FirebaseServices, data: Record<string, unknown>): Record<string, unknown> {
  const uid = fb.auth.currentUser?.uid
  return uid ? { ...data, ownerId: uid } : data
}

function buildStudentWrite(
  existing: Student | null,
  patch: Partial<Omit<Student, 'id'>>,
  now: string,
  ownerId?: string,
): StudentWrite {
  const clean = compact(patch)
  // Optional profile fields can be cleared by passing '' or undefined; those
  // keys are removed from state and deleted from Firestore documents.
  const removable = [
    'nameMy',
    'age',
    'occupation',
    'learningGoal',
    'focusSkills',
    'schedule',
    'scheduleTimezone',
    'nextLessonTopic',
    'notes',
    'homework',
    'homeworkTombstones',
    'exams',
    'examTombstones',
  ] as const
  const removed = removable.filter((key) => {
    if (!(key in patch)) return false
    const value = patch[key]
    return value === undefined || value === null || value === ''
  })

  const payload: Record<string, unknown> = { ...clean }
  const localPatch: Record<string, unknown> = { ...clean }
  removed.forEach((key) => {
    delete payload[key]
    delete localPatch[key]
    payload[key] = deleteField()
    localPatch[key] = undefined
  })

  payload.updatedAt = now
  localPatch.updatedAt = now
  if (ownerId) payload.ownerId = ownerId

  if ('homework' in patch) {
    const merged = mergeTimestampedItems<HomeworkRecord>(
      existing?.homework,
      patch.homework,
      existing?.homeworkTombstones,
      now,
    )
    if (merged.items.length > 0) {
      payload.homework = merged.items
      localPatch.homework = merged.items
    } else {
      payload.homework = deleteField()
      localPatch.homework = undefined
    }
    if (Object.keys(merged.tombstones).length > 0) {
      payload.homeworkTombstones = merged.tombstones
      localPatch.homeworkTombstones = merged.tombstones
    } else if (existing?.homeworkTombstones) {
      payload.homeworkTombstones = deleteField()
      localPatch.homeworkTombstones = undefined
    }
  }

  if ('exams' in patch) {
    const merged = mergeTimestampedItems<ExamRecord>(
      existing?.exams,
      patch.exams,
      existing?.examTombstones,
      now,
    )
    if (merged.items.length > 0) {
      payload.exams = merged.items
      localPatch.exams = merged.items
    } else {
      payload.exams = deleteField()
      localPatch.exams = undefined
    }
    if (Object.keys(merged.tombstones).length > 0) {
      payload.examTombstones = merged.tombstones
      localPatch.examTombstones = merged.tombstones
    } else if (existing?.examTombstones) {
      payload.examTombstones = deleteField()
      localPatch.examTombstones = undefined
    }
  }

  return { payload, localPatch }
}

function applyLocalPatch<T extends { id: string }>(
  records: T[],
  id: string,
  patch: Record<string, unknown>,
): T[] {
  return records.map((record) => {
    if (record.id !== id) return record
    const next = { ...record, ...patch } as Record<string, unknown>
    Object.keys(patch).forEach((key) => {
      if (next[key] === undefined) delete next[key]
    })
    return next as unknown as T
  })
}

export function DataProvider({ children }: { children: ReactNode }) {
  const cloudConfigured = hasFirebaseConfig
  const [cloudOptIn, setCloudOptInState] = useState<boolean>(readCloudOptIn)
  // Local-first: Firestore only activates when credentials exist AND the
  // teacher explicitly flips "Connect Firestore later" on.
  const configuredForCloud = cloudConfigured && cloudOptIn
  const localBoot = useMemo(() => (configuredForCloud ? null : loadLocalData()), [configuredForCloud])

  const [backend, setBackend] = useState<Backend>(configuredForCloud ? 'cloud' : 'local')
  const [status, setStatus] = useState<DataStatus>(configuredForCloud ? 'loading' : 'ready')
  const [schools, setSchools] = useState<School[]>(localBoot?.schools ?? [])
  const [students, setStudents] = useState<Student[]>(localBoot?.students ?? [])
  const [sessions, setSessions] = useState<SessionLog[]>(localBoot?.sessions ?? [])
  const [notice, setNotice] = useState<string | null>(null)
  const [syncState, setSyncState] = useState<SyncStatus>(
    configuredForCloud ? 'syncing' : 'signed-out',
  )
  const [syncIssue, setSyncIssue] = useState<FirebaseDiagnostic | null>(null)
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null)
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  )
  const [cloudRetryToken, setCloudRetryToken] = useState(0)

  const backendRef = useRef<Backend>(backend)
  useEffect(() => {
    backendRef.current = backend
  }, [backend])

  const schoolsRef = useRef<School[]>(schools)
  const studentsRef = useRef<Student[]>(students)
  const sessionsRef = useRef<SessionLog[]>(sessions)
  useEffect(() => {
    schoolsRef.current = schools
  }, [schools])
  useEffect(() => {
    studentsRef.current = students
  }, [students])
  useEffect(() => {
    sessionsRef.current = sessions
  }, [sessions])

  /* ---------------------------- online / offline --------------------------- */
  useEffect(() => {
    if (typeof window === 'undefined') return
    const handleOnline = () => {
      setOnline(true)
      if (!cloudConfigured || !cloudOptIn) return
      setSyncState((previous) => (previous === 'offline' || previous === 'error' ? 'syncing' : previous))
      setSyncIssue((previous) =>
        previous &&
        (previous.code === 'network/offline' ||
          previous.code === 'auth/network-request-failed' ||
          previous.code === 'unavailable')
          ? null
          : previous,
      )
      setCloudRetryToken((token) => token + 1)
    }
    const handleOffline = () => {
      setOnline(false)
      if (!cloudConfigured || !cloudOptIn) return
      setSyncState('offline')
      setSyncIssue(offlineDiagnostic())
    }
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [cloudConfigured, cloudOptIn])

  /* ---------- Cloud: Auth + Firestore realtime listeners (with offline cache) ---------- */
  useEffect(() => {
    if (!configuredForCloud) {
      // Opted out (or credentials unavailable): keep what is on screen and
      // persist it on this device so switching back is seamless.
      if (backendRef.current === 'cloud') {
        try {
          window.localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
              version: 2,
              schools: schoolsRef.current,
              students: studentsRef.current,
              sessions: sessionsRef.current,
            }),
          )
        } catch {
          // Ignore storage errors — state still stays usable for this session.
        }
        setBackend('local')
        setStatus('ready')
        setNotice(null)
      }
      if (cloudOptIn && !cloudConfigured) {
        const issue = missingFirebaseConfigDiagnostic()
        setSyncState('error')
        setSyncIssue(issue)
        setNotice(`${issue.message} ${issue.hint}`)
      } else {
        setSyncState('signed-out')
        setSyncIssue(null)
        setNotice(null)
      }
      return
    }

    let fb: FirebaseServices | null = null
    try {
      fb = getFirebase()
    } catch (error) {
      const issue = diagnoseFirebaseError(error)
      setBackend('local')
      setStatus('ready')
      setSyncState('error')
      setSyncIssue(issue)
      setNotice(`Cloud sync unavailable: ${issue.message} ${issue.hint}`)
      return
    }

    if (!fb) {
      const issue = missingFirebaseConfigDiagnostic()
      setBackend('local')
      setStatus('ready')
      setSyncState('error')
      setSyncIssue(issue)
      setNotice(`${issue.message} ${issue.hint}`)
      return
    }

    const activeFb = fb
    setBackend('cloud')
    setStatus('loading')
    setSyncState('syncing')
    setSyncIssue(null)

    let cancelled = false
    let seeded = false
    const unsubscribers: Array<() => void> = []

    const detach = () => {
      unsubscribers.splice(0).forEach((unsubscribe) => unsubscribe())
    }

    const fallbackToLocal = (error: unknown) => {
      if (cancelled) return
      const issue = diagnoseFirebaseError(error)
      const browserOffline = typeof navigator !== 'undefined' && !navigator.onLine
      const offline =
        browserOffline ||
        issue.code === 'auth/network-request-failed' ||
        issue.code === 'network/offline' ||
        issue.code === 'unavailable'
      console.warn('SayarLog: cloud sync unavailable — switching to on-device storage.', error)
      detach()
      const local = loadLocalData()
      setSchools(local.schools)
      setStudents(local.students)
      setSessions(local.sessions)
      setBackend('local')
      setStatus('ready')
      setSyncState(offline ? 'offline' : 'error')
      setSyncIssue(offline ? offlineDiagnostic() : issue)
      setNotice(
        `Cloud sync unavailable: ${offline ? offlineDiagnostic().message : issue.message} ${
          offline ? offlineDiagnostic().hint : issue.hint
        }`,
      )
    }

    const connect = async () => {
      try {
        await ensureSignedIn(activeFb)
        if (cancelled) return

        const loaded = { schools: false, students: false, sessions: false }
        // Raw records as they arrive; each snapshot re-runs the safe in-memory migration.
        const latest: MigratableData = { groups: [], students: [], sessions: [] }
        const net = {
          schools: { fromCache: false, pending: false },
          students: { fromCache: false, pending: false },
          sessions: { fromCache: false, pending: false },
        }

        const applyLatest = () => {
          const normalized = migrateData(latest)
          setSchools(normalized.schools)
          setStudents(normalized.students)
          setSessions(normalized.sessions)
        }

        const refreshSyncState = () => {
          if (cancelled) return
          const allLoaded = loaded.schools && loaded.students && loaded.sessions
          const anyFromCache = net.schools.fromCache || net.students.fromCache || net.sessions.fromCache
          const anyPending = net.schools.pending || net.students.pending || net.sessions.pending
          const browserOffline = typeof navigator !== 'undefined' && !navigator.onLine
          if (browserOffline) {
            setSyncState('offline')
            return
          }
          if (anyFromCache) {
            setSyncState('syncing')
            return
          }
          if (anyPending) {
            setSyncState('syncing')
            return
          }
          if (allLoaded) {
            setSyncState('synced')
            setSyncIssue(null)
            setLastSyncedAt(new Date().toISOString())
          }
        }

        const maybeSeed = async () => {
          if (seeded || !loaded.schools || !loaded.students || !loaded.sessions) return
          seeded = true

          const isEmpty =
            (latest.groups?.length ?? 0) === 0 &&
            latest.students.length === 0 &&
            latest.sessions.length === 0

          // Never overwrite live cloud data: only seed when all three collections are empty.
          if (isEmpty) {
            try {
              const seed = createSeedData()
              const batch = writeBatch(activeFb.db)
              seed.schools.forEach(({ id, ...data }) =>
                batch.set(
                  doc(activeFb.db, SCHOOLS_COLLECTION, id),
                  withOwnerId(activeFb, compact(data)),
                ),
              )
              seed.students.forEach(({ id, ...data }) =>
                batch.set(
                  doc(activeFb.db, 'students', id),
                  withOwnerId(activeFb, compact(data)),
                ),
              )
              seed.sessions.forEach(({ id, ...data }) =>
                batch.set(
                  doc(activeFb.db, 'sessions', id),
                  withOwnerId(activeFb, compact(data)),
                ),
              )
              await batch.commit()

              if (!cancelled) {
                setSchools(seed.schools)
                setStudents(seed.students)
                setSessions(seed.sessions)
              }
            } catch (error) {
              console.warn('SayarLog: could not write starter data to Firestore.', error)
            }
          }

          if (!cancelled) {
            setStatus('ready')
            const allSynced =
              !net.schools.fromCache &&
              !net.students.fromCache &&
              !net.sessions.fromCache &&
              !net.schools.pending &&
              !net.students.pending &&
              !net.sessions.pending
            if (allSynced && (typeof navigator === 'undefined' || navigator.onLine)) {
              setSyncState('synced')
              setSyncIssue(null)
              setLastSyncedAt(new Date().toISOString())
            }
          }
        }

        unsubscribers.push(
          onSnapshot(
            collection(activeFb.db, SCHOOLS_COLLECTION),
            (snapshot) => {
              if (cancelled) return
              latest.groups = snapshot.docs.map((entry) => ({
                ...(entry.data() as Record<string, unknown>),
                id: entry.id,
              }))
              loaded.schools = true
              net.schools = {
                fromCache: snapshot.metadata.fromCache,
                pending: snapshot.metadata.hasPendingWrites,
              }
              applyLatest()
              refreshSyncState()
              void maybeSeed()
            },
            (error) => fallbackToLocal(error),
          ),
        )

        unsubscribers.push(
          onSnapshot(
            collection(activeFb.db, 'students'),
            (snapshot) => {
              if (cancelled) return
              latest.students = snapshot.docs.map((entry) => ({
                ...(entry.data() as Record<string, unknown>),
                id: entry.id,
              }))
              loaded.students = true
              net.students = {
                fromCache: snapshot.metadata.fromCache,
                pending: snapshot.metadata.hasPendingWrites,
              }
              applyLatest()
              refreshSyncState()
              void maybeSeed()
            },
            (error) => fallbackToLocal(error),
          ),
        )

        unsubscribers.push(
          onSnapshot(
            collection(activeFb.db, 'sessions'),
            (snapshot) => {
              if (cancelled) return
              latest.sessions = snapshot.docs.map((entry) => ({
                ...(entry.data() as Record<string, unknown>),
                id: entry.id,
              }))
              loaded.sessions = true
              net.sessions = {
                fromCache: snapshot.metadata.fromCache,
                pending: snapshot.metadata.hasPendingWrites,
              }
              applyLatest()
              refreshSyncState()
              void maybeSeed()
            },
            (error) => fallbackToLocal(error),
          ),
        )
      } catch (error) {
        fallbackToLocal(error)
      }
    }

    void connect()

    return () => {
      cancelled = true
      detach()
    }
  }, [configuredForCloud, cloudRetryToken, cloudConfigured, cloudOptIn])

  /* ---------- Local mode: persist to localStorage ---------- */
  useEffect(() => {
    if (backend !== 'local' || status !== 'ready') return
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ version: 2, schools, students, sessions }),
      )
    } catch (error) {
      console.warn('SayarLog: could not save data on this device.', error)
    }
  }, [backend, status, schools, students, sessions])

  const addSession = useCallback(async (input: NewSessionInput): Promise<SessionLog> => {
    const checks = input.subskillChecks ?? []
    const attendance = input.attendance ?? 'present'
    const attendanceOnly =
      input.attendanceOnly === true ||
      ((attendance === 'absent' || attendance === 'excused') && checks.length === 0)

    const selected = new Set<Skill>([
      ...(input.skills ?? []),
      input.skill,
      ...checks.map((c) => c.skill),
    ])
    const skills = SKILLS.filter((skill) => selected.has(skill))
    const derivedPercentages = buildSkillPercentages(checks)
    const providedPercentages = input.skillPercentages ?? {}
    const skillPercentages = attendanceOnly
      ? {}
      : Object.keys(providedPercentages).length > 0
        ? providedPercentages
        : derivedPercentages
    const derivedOverall = checks.length > 0 ? calculateOverallPercentage(checks) : null
    const overallPercentage = attendanceOnly
      ? 0
      : (input.overallPercentage ?? derivedOverall ?? input.score)

    const student = studentsRef.current.find((item) => item.id === input.studentId)
    const schoolId = input.schoolId || student?.schoolId || undefined
    const now = new Date().toISOString()

    const base = compact({
      ...input,
      schoolId,
      skill: attendanceOnly ? (input.skill || 'Speaking') : (skills[0] ?? input.skill),
      skills: attendanceOnly ? (input.skills?.length ? input.skills : [input.skill || 'Speaking']) : skills,
      source: input.source || DEFAULT_SCHOOL_TAG,
      attendance,
      attendanceOnly: attendanceOnly ? true : undefined,
      subskillChecks: attendanceOnly ? [] : checks,
      selectedSubskills: attendanceOnly ? undefined : input.selectedSubskills,
      flaggedDiagnosticIds: attendanceOnly ? undefined : input.flaggedDiagnosticIds,
      skillPercentages,
      overallPercentage,
      score: Math.round(overallPercentage),
      ratings: { ...skillPercentages },
      createdAt: now,
      updatedAt: now,
    })

    if (backendRef.current === 'cloud') {
      const fb = getFirebase()
      if (!fb) throw new Error('Firebase is not configured.')
      const reference = await addDoc(
        collection(fb.db, 'sessions'),
        withOwnerId(fb, base as Record<string, unknown>),
      )
      const session: SessionLog = { ...base, id: reference.id }
      // Optimistic update so charts and history react immediately; the
      // Firestore snapshot will replace this list with the canonical copy.
      setSessions((previous) =>
        sortSessionsDesc([session, ...previous.filter((item) => item.id !== session.id)]),
      )
      return session
    }

    const session: SessionLog = { ...base, id: newId() }
    setSessions((previous) => sortSessionsDesc([session, ...previous]))
    return session
  }, [])

  const deleteSession = useCallback(async (id: string): Promise<SessionLog | null> => {
    const removed = sessionsRef.current.find((session) => session.id === id) ?? null
    if (!removed) return null

    if (backendRef.current === 'cloud') {
      const fb = getFirebase()
      if (!fb) throw new Error('Firebase is not configured.')
      await deleteDoc(doc(fb.db, 'sessions', id))
    }

    setSessions((previous) => previous.filter((session) => session.id !== id))
    return removed
  }, [])

  const restoreSession = useCallback(async (session: SessionLog): Promise<void> => {
    const restored: SessionLog = {
      ...session,
      updatedAt: nextIsoTimestamp(session.updatedAt ?? session.createdAt),
    }
    if (backendRef.current === 'cloud') {
      const fb = getFirebase()
      if (!fb) throw new Error('Firebase is not configured.')
      const { id, ...data } = restored
      await setDoc(
        doc(fb.db, 'sessions', id),
        withOwnerId(fb, compact(data) as Record<string, unknown>),
      )
    }
    setSessions((previous) =>
      sortSessionsDesc([restored, ...previous.filter((item) => item.id !== restored.id)]),
    )
  }, [])

  const addStudent = useCallback(async (input: NewStudentInput): Promise<Student> => {
    const now = new Date().toISOString()
    const base = compact({
      ...input,
      name: input.name.trim(),
      schoolId: input.schoolId || '',
      source: input.source || DEFAULT_SCHOOL_TAG,
      createdAt: now,
      updatedAt: now,
    })

    if (backendRef.current === 'cloud') {
      const fb = getFirebase()
      if (!fb) throw new Error('Firebase is not configured.')
      const reference = await addDoc(
        collection(fb.db, 'students'),
        withOwnerId(fb, base as Record<string, unknown>),
      )
      const student: Student = { ...base, id: reference.id }
      setStudents((previous) => [...previous.filter((item) => item.id !== student.id), student])
      return student
    }

    const student: Student = { ...base, id: newId() }
    setStudents((previous) => [...previous, student])
    return student
  }, [])

  const applyStudentLocalPatch = useCallback((id: string, patch: Record<string, unknown>) => {
    setStudents((previous) => applyLocalPatch(previous, id, patch))
  }, [])

  const updateStudent = useCallback(
    async (id: string, patch: Partial<Omit<Student, 'id'>>): Promise<void> => {
      const now = new Date().toISOString()

      if (backendRef.current === 'cloud') {
        const fb = getFirebase()
        if (!fb) throw new Error('Firebase is not configured.')
        const ownerId = fb.auth.currentUser?.uid
        const write = await runTransaction(fb.db, async (transaction) => {
          const reference = doc(fb.db, 'students', id)
          const snapshot = await transaction.get(reference)
          if (!snapshot.exists()) throw new Error('Student no longer exists.')
          const existing = snapshot.data() as Student
          const next = buildStudentWrite(existing, patch, now, ownerId)
          transaction.update(reference, next.payload)
          return next
        })
        applyStudentLocalPatch(id, write.localPatch)
        return
      }

      const existing = studentsRef.current.find((student) => student.id === id) ?? null
      if (!existing) throw new Error('Student no longer exists.')
      const write = buildStudentWrite(existing, patch, now)
      applyStudentLocalPatch(id, write.localPatch)
    },
    [applyStudentLocalPatch],
  )

  /* -------------------------------- schools ------------------------------- */

  const addSchool = useCallback(
    async (input: Omit<School, 'id' | 'createdAt'>): Promise<School> => {
      const now = new Date().toISOString()
      const base = compact({
        ...input,
        name: input.name.trim(),
        description: input.description?.trim() ?? '',
        schedule: input.schedule?.trim() ?? '',
        timezone: input.timezone?.trim() || undefined,
        source: input.source || DEFAULT_SCHOOL_TAG,
        createdAt: now,
        updatedAt: now,
      })

      if (backendRef.current === 'cloud') {
        const fb = getFirebase()
        if (!fb) throw new Error('Firebase is not configured.')
        const reference = await addDoc(
          collection(fb.db, SCHOOLS_COLLECTION),
          withOwnerId(fb, base as Record<string, unknown>),
        )
        const school: School = { ...base, id: reference.id }
        setSchools((previous) => [...previous.filter((item) => item.id !== school.id), school])
        return school
      }

      const school: School = { ...base, id: newId() }
      setSchools((previous) => [...previous, school])
      return school
    },
    [],
  )

  const updateSchool = useCallback(
    async (id: string, patch: Partial<Omit<School, 'id'>>): Promise<void> => {
      const now = new Date().toISOString()
      const clean = compact(patch)
      const removable = ['timezone', 'focusSkills', 'subskillPresets'] as const
      const removed = removable.filter((key) => {
        if (!(key in patch)) return false
        const value = patch[key]
        return value === undefined || value === null || value === ''
      })
      const payload: Record<string, unknown> = { ...clean, updatedAt: now }
      const localPatch: Record<string, unknown> = { ...clean, updatedAt: now }
      removed.forEach((key) => {
        delete payload[key]
        delete localPatch[key]
        payload[key] = deleteField()
        localPatch[key] = undefined
      })
      if (backendRef.current === 'cloud') {
        const fb = getFirebase()
        if (!fb) throw new Error('Firebase is not configured.')
        const uid = fb.auth.currentUser?.uid
        if (uid) payload.ownerId = uid
        await updateDoc(doc(fb.db, SCHOOLS_COLLECTION, id), payload)
      }
      setSchools((previous) => applyLocalPatch(previous, id, localPatch))
    },
    [],
  )

  const deleteSchool = useCallback(async (id: string): Promise<void> => {
    const affected = studentsRef.current.filter((student) => student.schoolId === id)
    const now = new Date().toISOString()

    if (backendRef.current === 'cloud') {
      const fb = getFirebase()
      if (!fb) throw new Error('Firebase is not configured.')
      const batch = writeBatch(fb.db)
      affected.forEach((student) => {
        const update: Record<string, unknown> = {
          schoolId: '',
          groupId: '',
          updatedAt: now,
        }
        const uid = fb.auth.currentUser?.uid
        if (uid) update.ownerId = uid
        batch.update(doc(fb.db, 'students', student.id), update)
      })
      batch.delete(doc(fb.db, SCHOOLS_COLLECTION, id))
      await batch.commit()
    }

    setSchools((previous) => previous.filter((school) => school.id !== id))
    setStudents((previous) =>
      previous.map((student) =>
        student.schoolId === id ? { ...student, schoolId: '', updatedAt: now } : student,
      ),
    )
  }, [])

  /* ------------------------- migration / sample data ---------------------- */

  const runMigration = useCallback((): MigrationResult => {
    const at = new Date().toISOString()
    if (backendRef.current === 'local') {
      const raw = parseRawLocal()
      let legacyDetected = false
      if (raw) {
        if (Array.isArray(raw.groups) && !Array.isArray(raw.schools)) legacyDetected = true
        if (
          Array.isArray(raw.students) &&
          raw.students.some(
            (entry) =>
              typeof entry === 'object' &&
              entry !== null &&
              ('groupId' in entry || !('schoolId' in entry)),
          )
        ) {
          legacyDetected = true
        }
        if (
          Array.isArray(raw.sessions) &&
          raw.sessions.some(
            (entry) => typeof entry === 'object' && entry !== null && !('attendance' in entry),
          )
        ) {
          legacyDetected = true
        }
        const rawSchools = Array.isArray(raw.schools)
          ? raw.schools
          : Array.isArray(raw.groups)
            ? raw.groups
            : []
        if (Array.isArray(raw.students) && Array.isArray(raw.sessions)) {
          const normalized = migrateData({
            schools: rawSchools,
            students: raw.students,
            sessions: raw.sessions,
          })
          setSchools(normalized.schools)
          setStudents(normalized.students)
          setSessions(normalized.sessions)
          return {
            schools: normalized.schools.length,
            students: normalized.students.length,
            sessions: normalized.sessions.length,
            legacyDetected,
            at,
          }
        }
      }
    }
    // Cloud snapshots are already normalized on every update; re-run in memory.
    const normalized = migrateData({
      schools: schoolsRef.current,
      students: studentsRef.current,
      sessions: sessionsRef.current,
    }).sessions
    return {
      schools: schoolsRef.current.length,
      students: studentsRef.current.length,
      sessions: normalized.length,
      legacyDetected: false,
      at,
    }
  }, [])

  const resetSampleData = useCallback(async (): Promise<void> => {
    const seed = createSeedData()
    if (backendRef.current === 'cloud') {
      const fb = getFirebase()
      if (!fb) throw new Error('Firebase is not configured.')
      const batch = writeBatch(fb.db)
      seed.schools.forEach(({ id, ...data }) =>
        batch.set(
          doc(fb.db, SCHOOLS_COLLECTION, id),
          withOwnerId(fb, compact({ ...data, updatedAt: new Date().toISOString() })),
        ),
      )
      seed.students.forEach(({ id, ...data }) =>
        batch.set(
          doc(fb.db, 'students', id),
          withOwnerId(fb, compact({ ...data, updatedAt: new Date().toISOString() })),
        ),
      )
      seed.sessions.forEach(({ id, ...data }) =>
        batch.set(
          doc(fb.db, 'sessions', id),
          withOwnerId(fb, compact({ ...data, updatedAt: new Date().toISOString() })),
        ),
      )
      await batch.commit()
    }
    setSchools(seed.schools)
    setStudents(seed.students)
    setSessions(seed.sessions)
  }, [])

  /** Delete every document in a Firestore collection in safe 400-op batches. */
  const clearCloudCollection = useCallback(async (fb: NonNullable<ReturnType<typeof getFirebase>>, name: string) => {
    for (let pass = 0; pass < 40; pass += 1) {
      const snapshot = await getDocs(collection(fb.db, name))
      if (snapshot.empty) return
      const batch = writeBatch(fb.db)
      snapshot.docs.slice(0, 400).forEach((entry) => batch.delete(entry.ref))
      await batch.commit()
      if (snapshot.size <= 400) return
    }
  }, [])

  const resetAllData = useCallback(async (): Promise<ResetAllDataResult> => {
    const failedCollections: string[] = []
    if (backendRef.current === 'cloud') {
      const fb = getFirebase()
      if (!fb) {
        failedCollections.push('schools', 'students', 'sessions')
      } else {
        for (const name of [SCHOOLS_COLLECTION, 'students', 'sessions']) {
          try {
            await clearCloudCollection(fb, name)
          } catch (error) {
            console.warn(`SayarLog: could not clear Firestore collection "${name}".`, error)
            failedCollections.push(name)
          }
        }
      }
    }

    // Always clear local state/cache — even if cloud deletion partially failed —
    // so the device is left clean and the app stays usable offline.
    try {
      window.localStorage.removeItem(STORAGE_KEY)
      window.localStorage.removeItem(LEGACY_CALENDAR_KEY)
    } catch (error) {
      console.warn('SayarLog: could not clear the local device cache.', error)
    }
    setSchools([])
    setStudents([])
    setSessions([])

    return { cloudSynced: failedCollections.length === 0, failedCollections }
  }, [clearCloudCollection])

  const dismissNotice = useCallback(() => setNotice(null), [])

  const setCloudOptIn = useCallback(
    (enabled: boolean) => {
      writeCloudOptIn(enabled)
      setCloudOptInState(enabled)
      if (!enabled) {
        setSyncState('signed-out')
        setSyncIssue(null)
        return
      }
      if (!cloudConfigured) {
        const issue = missingFirebaseConfigDiagnostic()
        setSyncState('error')
        setSyncIssue(issue)
        setNotice(`${issue.message} ${issue.hint}`)
        return
      }
      setSyncState('syncing')
      setSyncIssue(null)
    },
    [cloudConfigured],
  )

  const syncNow = useCallback(async (): Promise<SyncNowResult> => {
    if (!cloudConfigured) {
      const issue = missingFirebaseConfigDiagnostic()
      setSyncState(cloudOptIn ? 'error' : 'signed-out')
      setSyncIssue(issue)
      return { ok: false, status: cloudOptIn ? 'error' : 'signed-out', message: issue.message, hint: issue.hint }
    }
    if (!cloudOptIn) {
      const message = 'Cloud sync is turned off on this device.'
      const hint = 'Turn on “Connect Firestore later” above, then tap Sync now to connect Firestore.'
      setSyncState('signed-out')
      setSyncIssue(null)
      setNotice(`${message} ${hint}`)
      return { ok: false, status: 'signed-out', message, hint }
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const issue = offlineDiagnostic()
      setSyncState('offline')
      setSyncIssue(issue)
      return { ok: false, status: 'offline', message: issue.message, hint: issue.hint }
    }

    let fb: FirebaseServices | null = null
    try {
      fb = getFirebase()
    } catch (error) {
      const issue = diagnoseFirebaseError(error)
      setSyncState('error')
      setSyncIssue(issue)
      return { ok: false, status: 'error', message: issue.message, hint: issue.hint }
    }
    if (!fb) {
      const issue = missingFirebaseConfigDiagnostic()
      setSyncState('error')
      setSyncIssue(issue)
      return { ok: false, status: 'error', message: issue.message, hint: issue.hint }
    }

    setSyncState('syncing')
    setSyncIssue(null)
    try {
      await ensureSignedIn(fb)
      // Force a server round-trip so rules, auth domain and connectivity are checked.
      await Promise.all([
        getDocsFromServer(collection(fb.db, SCHOOLS_COLLECTION)),
        getDocsFromServer(collection(fb.db, 'students')),
        getDocsFromServer(collection(fb.db, 'sessions')),
      ])
      setSyncState('synced')
      setSyncIssue(null)
      setNotice(null)
      setLastSyncedAt(new Date().toISOString())
      if (backendRef.current !== 'cloud') setCloudRetryToken((token) => token + 1)
      return { ok: true, status: 'synced', message: 'Firestore sync check succeeded. Everything is up to date.' }
    } catch (error) {
      const issue = diagnoseFirebaseError(error)
      const offline =
        (typeof navigator !== 'undefined' && !navigator.onLine) ||
        issue.code === 'auth/network-request-failed' ||
        issue.code === 'network/offline'
      const nextStatus: SyncStatus = offline ? 'offline' : 'error'
      setSyncState(nextStatus)
      setSyncIssue(offline ? offlineDiagnostic() : issue)
      setNotice(`${offline ? offlineDiagnostic().message : issue.message} ${
        offline ? offlineDiagnostic().hint : issue.hint
      }`)
      const finalIssue = offline ? offlineDiagnostic() : issue
      return { ok: false, status: nextStatus, message: finalIssue.message, hint: finalIssue.hint }
    }
  }, [cloudConfigured, cloudOptIn])

  const exportBackup = useCallback((): ExportBackupResult => {
    const payload = {
      app: 'SayarLog',
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      schools: schoolsRef.current,
      students: studentsRef.current,
      sessions: sessionsRef.current,
    }
    try {
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `sayarlog-export-${todayInputValue()}.json`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      return { ok: true, message: 'JSON backup downloaded — keep it somewhere safe.' }
    } catch (error) {
      console.error('SayarLog: could not export data.', error)
      return { ok: false, message: 'Could not create the export file in this browser.' }
    }
  }, [])

  const value = useMemo<DataContextValue>(
    () => ({
      schools,
      students,
      sessions,
      status,
      backend,
      cloudConfigured,
      cloudOptIn,
      setCloudOptIn,
      syncStatus: syncState,
      syncIssue,
      lastSyncedAt,
      online,
      syncNow,
      exportBackup,
      notice,
      dismissNotice,
      addStudent,
      updateStudent,
      addSession,
      deleteSession,
      restoreSession,
      addSchool,
      updateSchool,
      deleteSchool,
      runMigration,
      resetSampleData,
      resetAllData,
    }),
    [
      schools,
      students,
      sessions,
      status,
      backend,
      cloudConfigured,
      cloudOptIn,
      setCloudOptIn,
      syncState,
      syncIssue,
      lastSyncedAt,
      online,
      syncNow,
      exportBackup,
      notice,
      dismissNotice,
      addStudent,
      updateStudent,
      addSession,
      deleteSession,
      restoreSession,
      addSchool,
      updateSchool,
      deleteSchool,
      runMigration,
      resetSampleData,
      resetAllData,
    ],
  )

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData(): DataContextValue {
  const context = useContext(DataContext)
  if (!context) throw new Error('useData must be used inside <DataProvider>.')
  return context
}

/** Re-exported so UI helpers can badge attendance-only records consistently. */
export { isAttendanceOnly }
