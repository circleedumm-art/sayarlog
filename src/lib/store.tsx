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
  onSnapshot,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'
import {
  DEFAULT_SCHOOL_TAG,
  SKILLS,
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
import { ensureSignedIn, getFirebase, hasFirebaseConfig } from './firebase'
import { migrateData, type MigratableData } from './migrate'
import { compact, newId } from './utils'
import { isAttendanceOnly, sortSessionsDesc } from './progress'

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

/** Login-ready sync badge: local only · ready for Firestore · synced. */
export type SyncStatus = 'local' | 'ready' | 'synced'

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
  /** Derived sync badge state: Local Only · Ready for Firestore · Synced */
  syncStatus: SyncStatus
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
      return
    }
    const fb = getFirebase()
    if (!fb) return

    setBackend('cloud')
    setStatus('loading')

    let cancelled = false
    let seeded = false
    const unsubscribers: Array<() => void> = []

    const detach = () => {
      unsubscribers.splice(0).forEach((unsubscribe) => unsubscribe())
    }

    const fallbackToLocal = (error: unknown) => {
      if (cancelled) return
      console.warn('SayarLog: cloud sync unavailable — switching to on-device storage.', error)
      detach()
      const local = loadLocalData()
      setSchools(local.schools)
      setStudents(local.students)
      setSessions(local.sessions)
      setBackend('local')
      setStatus('ready')
      setNotice(
        'Cloud sync is unavailable right now, so SayarLog is saving to this device. Check your Firebase setup and reload to reconnect.',
      )
    }

    const connect = async () => {
      try {
        await ensureSignedIn(fb)
        if (cancelled) return

        const loaded = { schools: false, students: false, sessions: false }
        // Raw records as they arrive; each snapshot re-runs the safe in-memory migration.
        const latest: MigratableData = { groups: [], students: [], sessions: [] }

        const applyLatest = () => {
          const normalized = migrateData(latest)
          setSchools(normalized.schools)
          setStudents(normalized.students)
          setSessions(normalized.sessions)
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
              const batch = writeBatch(fb.db)
              seed.schools.forEach(({ id, ...data }) =>
                batch.set(doc(fb.db, SCHOOLS_COLLECTION, id), compact(data)),
              )
              seed.students.forEach(({ id, ...data }) =>
                batch.set(doc(fb.db, 'students', id), compact(data)),
              )
              seed.sessions.forEach(({ id, ...data }) =>
                batch.set(doc(fb.db, 'sessions', id), compact(data)),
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

          if (!cancelled) setStatus('ready')
        }

        unsubscribers.push(
          onSnapshot(
            collection(fb.db, SCHOOLS_COLLECTION),
            (snapshot) => {
              latest.groups = snapshot.docs.map((entry) => ({
                ...(entry.data() as Record<string, unknown>),
                id: entry.id,
              }))
              loaded.schools = true
              applyLatest()
              void maybeSeed()
            },
            (error) => fallbackToLocal(error),
          ),
        )

        unsubscribers.push(
          onSnapshot(
            collection(fb.db, 'students'),
            (snapshot) => {
              latest.students = snapshot.docs.map((entry) => ({
                ...(entry.data() as Record<string, unknown>),
                id: entry.id,
              }))
              loaded.students = true
              applyLatest()
              void maybeSeed()
            },
            (error) => fallbackToLocal(error),
          ),
        )

        unsubscribers.push(
          onSnapshot(
            collection(fb.db, 'sessions'),
            (snapshot) => {
              latest.sessions = snapshot.docs.map((entry) => ({
                ...(entry.data() as Record<string, unknown>),
                id: entry.id,
              }))
              loaded.sessions = true
              applyLatest()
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
  }, [configuredForCloud])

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
      createdAt: new Date().toISOString(),
    })

    if (backendRef.current === 'cloud') {
      const fb = getFirebase()
      if (!fb) throw new Error('Firebase is not configured.')
      const reference = await addDoc(collection(fb.db, 'sessions'), base)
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
    if (backendRef.current === 'cloud') {
      const fb = getFirebase()
      if (!fb) throw new Error('Firebase is not configured.')
      const { id, ...data } = session
      await setDoc(doc(fb.db, 'sessions', id), compact(data))
    }
    setSessions((previous) =>
      sortSessionsDesc([session, ...previous.filter((item) => item.id !== session.id)]),
    )
  }, [])

  const addStudent = useCallback(async (input: NewStudentInput): Promise<Student> => {
    const base = compact({
      ...input,
      name: input.name.trim(),
      schoolId: input.schoolId || '',
      source: input.source || DEFAULT_SCHOOL_TAG,
      createdAt: new Date().toISOString(),
    })

    if (backendRef.current === 'cloud') {
      const fb = getFirebase()
      if (!fb) throw new Error('Firebase is not configured.')
      const reference = await addDoc(collection(fb.db, 'students'), base)
      const student: Student = { ...base, id: reference.id }
      setStudents((previous) => [...previous.filter((item) => item.id !== student.id), student])
      return student
    }

    const student: Student = { ...base, id: newId() }
    setStudents((previous) => [...previous, student])
    return student
  }, [])

  const updateStudent = useCallback(
    async (id: string, patch: Partial<Omit<Student, 'id'>>): Promise<void> => {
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
        'exams',
      ] as const
      const removed = removable.filter((key) => {
        if (!(key in patch)) return false
        const value = patch[key]
        return value === undefined || value === null || value === ''
      })
      const payload: Record<string, unknown> = { ...clean }
      removed.forEach((key) => {
        delete payload[key]
        payload[key] = deleteField()
      })

      if (backendRef.current === 'cloud') {
        const fb = getFirebase()
        if (!fb) throw new Error('Firebase is not configured.')
        await updateDoc(doc(fb.db, 'students', id), payload)
      }

      setStudents((previous) =>
        previous.map((student) => {
          if (student.id !== id) return student
          const next = { ...student, ...clean } as Record<string, unknown>
          removed.forEach((key) => delete next[key])
          return next as unknown as Student
        }),
      )
    },
    [],
  )

  /* -------------------------------- schools ------------------------------- */

  const addSchool = useCallback(
    async (input: Omit<School, 'id' | 'createdAt'>): Promise<School> => {
      const base = compact({
        ...input,
        name: input.name.trim(),
        description: input.description?.trim() ?? '',
        schedule: input.schedule?.trim() ?? '',
        timezone: input.timezone?.trim() || undefined,
        source: input.source || DEFAULT_SCHOOL_TAG,
        createdAt: new Date().toISOString(),
      })

      if (backendRef.current === 'cloud') {
        const fb = getFirebase()
        if (!fb) throw new Error('Firebase is not configured.')
        const reference = await addDoc(collection(fb.db, SCHOOLS_COLLECTION), base)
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
      const clean = compact(patch)
      const removable = ['timezone', 'focusSkills', 'subskillPresets'] as const
      const removed = removable.filter((key) => {
        if (!(key in patch)) return false
        const value = patch[key]
        return value === undefined || value === null || value === ''
      })
      const payload: Record<string, unknown> = { ...clean }
      removed.forEach((key) => {
        delete payload[key]
        payload[key] = deleteField()
      })
      if (backendRef.current === 'cloud') {
        const fb = getFirebase()
        if (!fb) throw new Error('Firebase is not configured.')
        await updateDoc(doc(fb.db, SCHOOLS_COLLECTION, id), payload)
      }
      setSchools((previous) =>
        previous.map((school) => {
          if (school.id !== id) return school
          const next = { ...school, ...clean } as Record<string, unknown>
          removed.forEach((key) => delete next[key])
          return next as unknown as School
        }),
      )
    },
    [],
  )

  const deleteSchool = useCallback(async (id: string): Promise<void> => {
    const affected = studentsRef.current.filter((student) => student.schoolId === id)

    if (backendRef.current === 'cloud') {
      const fb = getFirebase()
      if (!fb) throw new Error('Firebase is not configured.')
      const batch = writeBatch(fb.db)
      affected.forEach((student) => {
        batch.update(doc(fb.db, 'students', student.id), { schoolId: '', groupId: '' })
      })
      batch.delete(doc(fb.db, SCHOOLS_COLLECTION, id))
      await batch.commit()
    }

    setSchools((previous) => previous.filter((school) => school.id !== id))
    setStudents((previous) =>
      previous.map((student) =>
        student.schoolId === id ? { ...student, schoolId: '' } : student,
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
        batch.set(doc(fb.db, SCHOOLS_COLLECTION, id), compact(data)),
      )
      seed.students.forEach(({ id, ...data }) =>
        batch.set(doc(fb.db, 'students', id), compact(data)),
      )
      seed.sessions.forEach(({ id, ...data }) =>
        batch.set(doc(fb.db, 'sessions', id), compact(data)),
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

  const setCloudOptIn = useCallback((enabled: boolean) => {
    writeCloudOptIn(enabled)
    setCloudOptInState(enabled)
  }, [])

  const syncStatus: SyncStatus =
    backend === 'cloud' && status === 'ready'
      ? 'synced'
      : cloudConfigured || cloudOptIn
        ? 'ready'
        : 'local'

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
      syncStatus,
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
      syncStatus,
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
