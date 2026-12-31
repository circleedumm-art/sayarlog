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
import { onAuthStateChanged } from 'firebase/auth'
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type QuerySnapshot,
} from 'firebase/firestore'
import {
  DEFAULT_SCHOOL_TAG,
  LEGACY_THEME_ID_MAP,
  SKILLS,
  THEME_IDS,
  type ColorMode,
  type CustomDiagnosticCheck,
  type ExamRecord,
  type HomeworkRecord,
  type NewSessionInput,
  type NewStudentInput,
  type SayarCheckConfig,
  type School,
  type SessionLog,
  type SessionVocabItem,
  type Skill,
  type Student,
  type TeacherHonorific,
  type ThemeId,
  type VocabEntry,
  type VocabEntryInput,
} from '../types'
import { createSeedData } from '../data/seed'
import { normalizeSayarCheckConfig } from '../services/sayarcheckBridge'
import { MY_COPY } from './copy/my'
import {
  buildSkillPercentages,
  calculateOverallPercentage,
} from '../data/subskillChecklists'
import {
  deleteCloudAccount,
  diagnoseFirebaseError,
  getFirebase,
  hasFirebaseConfig,
  missingFirebaseConfigDiagnostic,
  offlineDiagnostic,
  signInWithEmail as signInEmailCloud,
  signInWithGoogle as signInGoogleCloud,
  signOutCloud,
  signUpWithEmail as signUpEmailCloud,
  updateCloudAuthProfile,
  type FirebaseDiagnostic,
  type FirebaseServices,
} from './firebase'
import { migrateData, type MigratableData } from './migrate'
import { compact, newId, todayInputValue } from './utils'
import {
  backfillStudentCodes,
  generateStudentCode,
  normalizeStudentCode,
} from './studentCode'
import { dedupeVocabEntries, normalizeVocabKey } from './vocab'
import { isAttendanceOnly, sortSessionsDesc } from './progress'
import {
  filterTombstonedItems,
  mergeTimestampedItems,
  mergeTombstonedItems,
  mergeTombstones,
  mergeVersionedRecords,
  nextIsoTimestamp,
} from './syncMerge'

export const STORAGE_KEY = 'sayarlog:data:v1'

/** Human-readable sync state shown in the header and /account. */
export type SyncStatus = 'signed-out' | 'syncing' | 'synced' | 'offline' | 'error'

export type DefaultLanguage = 'en' | 'my'

export interface CloudProfile {
  displayName: string
  email: string
  photoURL?: string
  initials?: string
  defaultLanguage: DefaultLanguage
  /** Optional teacher honorific used softly in greetings and reports */
  honorific?: TeacherHonorific
  /** Mood palette preference, mirrored from local preferences */
  theme?: ThemeId
  /** Light/dark preference, mirrored from local preferences */
  colorMode?: ColorMode
  /** Display-only Myanmar numerals preference, mirrored from local preferences */
  myanmarNumerals?: boolean
  /** Optional Connected Apps → SayarCheck configuration */
  sayarCheck?: SayarCheckConfig
  updatedAt?: string
}

export interface ProfileInput {
  displayName: string
  photoURL?: string
  initials?: string
  defaultLanguage?: DefaultLanguage
  honorific?: TeacherHonorific
  theme?: ThemeId
  colorMode?: ColorMode
  myanmarNumerals?: boolean
  sayarCheck?: SayarCheckConfig
}

export interface AuthUserSummary {
  uid: string
  email: string
  displayName: string
  photoURL: string
}

export interface DataCounts {
  groups: number
  students: number
  sessions: number
}

export type ConflictChoice = 'cloud' | 'device' | 'merge'

export interface SyncConflict {
  local: DataCounts
  cloud: DataCounts
}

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
  customDiagnostics: CustomDiagnosticCheck[]
  vocabBank: VocabEntry[]
}


function normalizeCustomDiagnostics(value: unknown): CustomDiagnosticCheck[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const records: CustomDiagnosticCheck[] = []
  value.forEach((raw) => {
    if (!raw || typeof raw !== 'object') return
    const entry = raw as Partial<CustomDiagnosticCheck>
    const id = typeof entry.id === 'string' ? entry.id.trim() : ''
    const subskillId = typeof entry.subskillId === 'string' ? entry.subskillId.trim() : ''
    const labelEn = typeof entry.labelEn === 'string' ? entry.labelEn.trim().slice(0, 240) : ''
    const skill = entry.skill
    if (
      !id ||
      !subskillId ||
      !labelEn ||
      !skill ||
      !SKILLS.includes(skill) ||
      seen.has(id)
    ) {
      return
    }
    seen.add(id)
    const focus = entry.cambridgeFocus
    const createdAt =
      typeof entry.createdAt === 'string' && entry.createdAt
        ? entry.createdAt
        : new Date().toISOString()
    records.push({
      id,
      subskillId,
      skill,
      labelEn,
      ...(typeof entry.labelMy === 'string' && entry.labelMy.trim()
        ? { labelMy: entry.labelMy.trim().slice(0, 240) }
        : {}),
      ...(focus === 'communicative' ||
      focus === 'discourse' ||
      focus === 'pronunciation' ||
      focus === 'language-control'
        ? { cambridgeFocus: focus }
        : {}),
      enabled: entry.enabled !== false,
      ...(entry.deleted === true ? { deleted: true } : {}),
      createdAt,
      ...(typeof entry.updatedAt === 'string' && entry.updatedAt
        ? { updatedAt: entry.updatedAt }
        : {}),
    })
  })
  return records
}

function normalizeVocabEntries(value: unknown): VocabEntry[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const records: VocabEntry[] = []
  value.forEach((raw) => {
    if (!raw || typeof raw !== 'object') return
    const entry = raw as Record<string, unknown>
    const id = typeof entry.id === 'string' ? entry.id.trim() : ''
    const term =
      typeof entry.term === 'string'
        ? entry.term.replace(/\s+/g, ' ').trim().slice(0, 240)
        : ''
    const meaning = typeof entry.meaning === 'string' ? entry.meaning.trim().slice(0, 600) : ''
    if (!id || seen.has(id) || !term) return
    seen.add(id)
    const normalizedKey =
      typeof entry.normalizedKey === 'string' && entry.normalizedKey.trim()
        ? entry.normalizedKey.trim()
        : normalizeVocabKey(term)
    const studentIds = Array.isArray(entry.studentIds)
      ? [
          ...new Set(
            entry.studentIds
              .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
              .map((item) => item.trim()),
          ),
        ]
      : []
    const sessionIds = Array.isArray(entry.sessionIds)
      ? [
          ...new Set(
            entry.sessionIds
              .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
              .map((item) => item.trim()),
          ),
        ]
      : []
    records.push({
      id,
      term,
      meaning,
      normalizedKey,
      studentIds,
      ...(sessionIds.length > 0 ? { sessionIds } : {}),
      ...(typeof entry.example === 'string' && entry.example.trim()
        ? { example: entry.example.trim().slice(0, 600) }
        : {}),
      ...(entry.deleted === true ? { deleted: true } : {}),
      ...(typeof entry.createdAt === 'string' && entry.createdAt
        ? { createdAt: entry.createdAt }
        : {}),
      ...(typeof entry.updatedAt === 'string' && entry.updatedAt
        ? { updatedAt: entry.updatedAt }
        : {}),
      ...(typeof entry.ownerId === 'string' && entry.ownerId
        ? { ownerId: entry.ownerId }
        : {}),
    })
  })
  return records
}

function parseRawLocal(): Partial<
  Record<keyof MigratableData | 'customDiagnostics' | 'vocabBank', unknown>
> | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<
      Record<keyof MigratableData | 'customDiagnostics' | 'vocabBank', unknown>
    > | null
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch (error) {
    console.warn('SayarLog: could not read raw saved device data.', error)
    return null
  }
}

function loadStoredGuestData(): LocalData | null {
  const parsed = parseRawLocal()
  if (!parsed) return null
  const rawSchools = Array.isArray(parsed.schools)
    ? parsed.schools
    : Array.isArray(parsed.groups)
      ? parsed.groups
      : null
  if (rawSchools && Array.isArray(parsed.students) && Array.isArray(parsed.sessions)) {
    // Migrate old records in memory without discarding any fields.
    const migrated = migrateData({
      schools: rawSchools,
      students: parsed.students,
      sessions: parsed.sessions,
    })
    return {
      ...migrated,
      students: backfillStudentCodes(migrated.students).students,
      customDiagnostics: normalizeCustomDiagnostics(parsed.customDiagnostics),
      vocabBank: normalizeVocabEntries(parsed.vocabBank),
    }
  }
  return null
}

function emptyVocabBank(): Pick<LocalData, 'vocabBank'> {
  return { vocabBank: [] }
}

function createSeedLocalData(): LocalData {
  const seed = createSeedData()
  return {
    ...seed,
    students: backfillStudentCodes(seed.students).students,
    customDiagnostics: [],
    ...emptyVocabBank(),
  }
}

function loadLocalData(): LocalData {
  return loadStoredGuestData() ?? createSeedLocalData()
}

function hasStoredGuestData(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== null
  } catch {
    return false
  }
}

function saveGuestData(data: LocalData): void {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 2,
        schools: data.schools,
        students: data.students,
        sessions: data.sessions,
        customDiagnostics: data.customDiagnostics,
        vocabBank: data.vocabBank,
      }),
    )
  } catch (error) {
    console.warn('SayarLog: could not save guest data on this device.', error)
  }
}

function clearGuestStorage(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage may be unavailable — nothing else to clear.
  }
}

function dataCounts(data: LocalData): DataCounts {
  return {
    groups: data.schools.length,
    students: data.students.length,
    sessions: data.sessions.length,
  }
}

function totalCount(counts: DataCounts): number {
  return counts.groups + counts.students + counts.sessions
}

function sanitizePhotoUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  if (!trimmed) return undefined
  if (/^https?:\/\//i.test(trimmed) || /^data:image\//i.test(trimmed)) {
    return trimmed.slice(0, 320_000)
  }
  return undefined
}

function sanitizeInitials(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const cleaned = value.replace(/[^\p{L}\p{N}]/gu, '').trim().slice(0, 2).toUpperCase()
  return cleaned || undefined
}

function normalizeDefaultLanguage(value: unknown): DefaultLanguage {
  return value === 'my' ? 'my' : 'en'
}

function normalizeThemeId(value: unknown): ThemeId | undefined {
  if (typeof value !== 'string') return undefined
  if ((THEME_IDS as readonly string[]).includes(value)) return value as ThemeId
  return LEGACY_THEME_ID_MAP[value]
}

function normalizeColorMode(value: unknown): ColorMode | undefined {
  return value === 'light' || value === 'dark' || value === 'system' ? value : undefined
}

function normalizeTeacherHonorific(value: unknown): TeacherHonorific | undefined {
  return value === 'sayar' || value === 'sayarma' ? value : undefined
}

function normalizeBoolean(value: unknown): boolean | undefined {
  return typeof value === 'boolean' ? value : undefined
}

function normalizeProfile(
  raw: Record<string, unknown> | undefined,
  fallback?: { displayName?: string; email?: string; photoURL?: string },
): CloudProfile {
  const displayName =
    typeof raw?.displayName === 'string' && raw.displayName.trim()
      ? raw.displayName.trim().slice(0, 80)
      : (fallback?.displayName ?? '').trim().slice(0, 80)
  const email =
    typeof raw?.email === 'string' && raw.email.trim()
      ? raw.email.trim().slice(0, 160)
      : (fallback?.email ?? '').trim().slice(0, 160)
  const photoURL = sanitizePhotoUrl(raw?.photoURL) ?? sanitizePhotoUrl(fallback?.photoURL)
  const initials = sanitizeInitials(raw?.initials)
  const updatedAt = typeof raw?.updatedAt === 'string' ? raw.updatedAt : undefined
  const honorific = normalizeTeacherHonorific(raw?.honorific)
  const theme = normalizeThemeId(raw?.theme)
  const colorMode = normalizeColorMode(raw?.colorMode)
  const myanmarNumerals = normalizeBoolean(raw?.myanmarNumerals)
  const rawSayarCheck = raw?.sayarCheck
  const sayarCheck =
    rawSayarCheck && typeof rawSayarCheck === 'object'
      ? normalizeSayarCheckConfig(rawSayarCheck)
      : undefined
  return {
    displayName,
    email,
    ...(photoURL ? { photoURL } : {}),
    ...(initials ? { initials } : {}),
    defaultLanguage: normalizeDefaultLanguage(raw?.defaultLanguage),
    ...(honorific ? { honorific } : {}),
    ...(theme ? { theme } : {}),
    ...(colorMode ? { colorMode } : {}),
    ...(myanmarNumerals !== undefined ? { myanmarNumerals } : {}),
    ...(sayarCheck ? { sayarCheck } : {}),
    ...(updatedAt ? { updatedAt } : {}),
  }
}

function sameSayarCheckConfig(
  a: SayarCheckConfig | undefined,
  b: SayarCheckConfig | undefined,
): boolean {
  if (!a && !b) return true
  if (!a || !b) return false
  return (
    a.enabled === b.enabled &&
    a.autoSync === b.autoSync &&
    a.baseUrl === b.baseUrl &&
    a.syncKey === b.syncKey &&
    (a.lastImportedAt ?? '') === (b.lastImportedAt ?? '')
  )
}

function sameCloudProfile(a: CloudProfile, b: CloudProfile): boolean {
  return (
    a.displayName === b.displayName &&
    a.email === b.email &&
    a.photoURL === b.photoURL &&
    a.initials === b.initials &&
    a.defaultLanguage === b.defaultLanguage &&
    a.honorific === b.honorific &&
    a.theme === b.theme &&
    a.colorMode === b.colorMode &&
    a.myanmarNumerals === b.myanmarNumerals &&
    sameSayarCheckConfig(a.sayarCheck, b.sayarCheck)
  )
}

function profileForFirestore(profile: CloudProfile, createdAt?: string): Record<string, unknown> {
  return compact({
    displayName: profile.displayName,
    email: profile.email,
    photoURL: profile.photoURL,
    initials: profile.initials,
    defaultLanguage: profile.defaultLanguage,
    honorific: profile.honorific,
    theme: profile.theme,
    colorMode: profile.colorMode,
    myanmarNumerals: profile.myanmarNumerals,
    sayarCheck: profile.sayarCheck,
    updatedAt: profile.updatedAt,
    createdAt,
  })
}

function dataFromMigratable(raw: MigratableData): LocalData {
  const normalized = migrateData(raw)
  const students = normalized.students.map(reconcileStudentTombstones)
  return {
    schools: normalized.schools,
    students: backfillStudentCodes(students).students,
    sessions: normalized.sessions,
    customDiagnostics: [],
    ...emptyVocabBank(),
  }
}

function mergeStudents(localStudents: Student[], cloudStudents: Student[]): Student[] {
  const byId = new Map<string, Student>()
  for (const student of localStudents) byId.set(student.id, student)
  for (const cloud of cloudStudents) {
    const local = byId.get(cloud.id)
    if (!local) {
      byId.set(cloud.id, cloud)
      continue
    }
    const localVersion = local.updatedAt || local.createdAt || ''
    const cloudVersion = cloud.updatedAt || cloud.createdAt || ''
    const base = cloudVersion >= localVersion ? cloud : local
    const homework = mergeTombstonedItems<HomeworkRecord>(
      local.homework?.filter((item) => item.deleted !== true),
      cloud.homework?.filter((item) => item.deleted !== true),
      local.homeworkTombstones,
      cloud.homeworkTombstones,
    )
    const exams = mergeTombstonedItems<ExamRecord>(
      local.exams,
      cloud.exams,
      local.examTombstones,
      cloud.examTombstones,
    )
    const next: Student = { ...base }
    const studentCode =
      normalizeStudentCode(local.studentCode) ?? normalizeStudentCode(cloud.studentCode)
    if (studentCode) next.studentCode = studentCode
    if (homework.items.length > 0) next.homework = homework.items
    else delete next.homework
    if (Object.keys(homework.tombstones).length > 0) {
      next.homeworkTombstones = homework.tombstones
    } else {
      delete next.homeworkTombstones
    }
    if (exams.items.length > 0) next.exams = exams.items
    else delete next.exams
    if (Object.keys(exams.tombstones).length > 0) {
      next.examTombstones = exams.tombstones
    } else {
      delete next.examTombstones
    }
    byId.set(cloud.id, next)
  }
  return [...byId.values()]
}

function mergeLocalAndCloud(local: LocalData, cloud: LocalData): LocalData {
  return {
    schools: mergeVersionedRecords<School>(local.schools, cloud.schools),
    students: mergeStudents(local.students, cloud.students),
    sessions: mergeVersionedRecords<SessionLog>(local.sessions, cloud.sessions),
    customDiagnostics: mergeVersionedRecords<CustomDiagnosticCheck>(
      local.customDiagnostics,
      cloud.customDiagnostics,
    ),
    vocabBank: mergeVersionedRecords<VocabEntry>(local.vocabBank, cloud.vocabBank),
  }
}

type CloudCollectionKey = 'schools' | 'students' | 'sessions'

const CLOUD_COLLECTIONS: ReadonlyArray<{ name: string; key: CloudCollectionKey }> = [
  { name: SCHOOLS_COLLECTION, key: 'schools' },
  { name: 'students', key: 'students' },
  { name: 'sessions', key: 'sessions' },
]

async function uploadDataToCloud(
  fb: FirebaseServices,
  uid: string,
  data: LocalData,
  deleteCandidates: Partial<Record<string, string[]>> = {},
): Promise<void> {
  const ops: Array<
    | { kind: 'delete'; ref: ReturnType<typeof doc> }
    | { kind: 'set'; ref: ReturnType<typeof doc>; data: Record<string, unknown> }
  > = []

  for (const def of CLOUD_COLLECTIONS) {
    const records = data[def.key] as unknown as Array<{ id: string } & Record<string, unknown>>
    const keep = new Set(records.map((record) => record.id))
    for (const id of deleteCandidates[def.name] ?? []) {
      if (!keep.has(id)) ops.push({ kind: 'delete', ref: doc(fb.db, def.name, id) })
    }
    for (const record of records) {
      const { id, ...rest } = record
      ops.push({
        kind: 'set',
        ref: doc(fb.db, def.name, id),
        data: { ...compact(rest), ownerId: uid },
      })
    }
  }

  const keepCustom = new Set(data.customDiagnostics.map((record) => record.id))
  for (const id of deleteCandidates.customDiagnostics ?? []) {
    if (!keepCustom.has(id)) {
      ops.push({
        kind: 'delete',
        ref: doc(fb.db, 'users', uid, 'customDiagnostics', id),
      })
    }
  }
  for (const record of data.customDiagnostics) {
    const { id, ...rest } = record
    ops.push({
      kind: 'set',
      ref: doc(fb.db, 'users', uid, 'customDiagnostics', id),
      data: { ...compact(rest), ownerId: uid },
    })
  }

  const keepVocab = new Set(data.vocabBank.map((record) => record.id))
  for (const id of deleteCandidates.vocabBank ?? []) {
    if (!keepVocab.has(id)) {
      ops.push({
        kind: 'delete',
        ref: doc(fb.db, 'users', uid, 'vocabBank', id),
      })
    }
  }
  for (const record of data.vocabBank) {
    const { id, ...rest } = record
    ops.push({
      kind: 'set',
      ref: doc(fb.db, 'users', uid, 'vocabBank', id),
      data: { ...compact(rest), ownerId: uid },
    })
  }

  for (let index = 0; index < ops.length; index += 400) {
    const batch = writeBatch(fb.db)
    for (const op of ops.slice(index, index + 400)) {
      if (op.kind === 'delete') batch.delete(op.ref)
      else batch.set(op.ref, op.data)
    }
    await batch.commit()
  }
}

function idsForCollections(data: LocalData): Record<string, string[]> {
  return {
    [SCHOOLS_COLLECTION]: data.schools.map((school) => school.id),
    students: data.students.map((student) => student.id),
    sessions: data.sessions.map((session) => session.id),
    customDiagnostics: data.customDiagnostics.map((record) => record.id),
    vocabBank: data.vocabBank.map((record) => record.id),
  }
}

interface ExistingCloudIds {
  schools: Set<string>
  students: Set<string>
  sessions: Set<string>
}

function existingCloudIdsFrom(data: LocalData): ExistingCloudIds {
  return {
    schools: new Set(data.schools.map((school) => school.id)),
    students: new Set(data.students.map((student) => student.id)),
    sessions: new Set(data.sessions.map((session) => session.id)),
  }
}

const EMPTY_CLOUD_IDS: ExistingCloudIds = {
  schools: new Set(),
  students: new Set(),
  sessions: new Set(),
}

/**
 * Sample / seed records use deterministic ids (grp-*, st-*, seed-*). Because
 * cloud collections live at the top level, two accounts must never write the
 * same document id. Remap deterministic ids to fresh unique ids before a
 * cloud upload, unless this account already owns that exact record. All
 * student/school references are updated with the new ids.
 */
function prepareForCloudUpload(data: LocalData, existing: ExistingCloudIds): LocalData {
  const isFixedSeedId = (id: string) =>
    id.startsWith('grp-') || id.startsWith('st-') || id.startsWith('seed-')

  const schoolIdMap = new Map<string, string>()
  const studentIdMap = new Map<string, string>()

  const schools = data.schools.map((school) => {
    if (!isFixedSeedId(school.id) || existing.schools.has(school.id)) return school
    const id = newId()
    schoolIdMap.set(school.id, id)
    return { ...school, id }
  })

  const students = data.students.map((student) => {
    let next = student
    if (isFixedSeedId(student.id) && !existing.students.has(student.id)) {
      const id = newId()
      studentIdMap.set(student.id, id)
      next = { ...next, id }
    }
    const mappedSchool = schoolIdMap.get(next.schoolId)
    if (mappedSchool) next = { ...next, schoolId: mappedSchool }
    return next
  })

  const sessions = data.sessions.map((session) => {
    let next = session
    if (isFixedSeedId(session.id) && !existing.sessions.has(session.id)) {
      next = { ...next, id: newId() }
    }
    const mappedStudent = studentIdMap.get(next.studentId)
    if (mappedStudent) next = { ...next, studentId: mappedStudent }
    if (next.schoolId && schoolIdMap.has(next.schoolId)) {
      next = { ...next, schoolId: schoolIdMap.get(next.schoolId) }
    }
    return next
  })

  return {
    schools,
    students: backfillStudentCodes(students).students,
    sessions,
    customDiagnostics: data.customDiagnostics,
    vocabBank: data.vocabBank,
  }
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

export interface CustomDiagnosticInput {
  subskillId: string
  skill: Skill
  labelEn: string
  labelMy?: string
  cambridgeFocus?: CustomDiagnosticCheck['cambridgeFocus']
}

export type CustomDiagnosticPatch = Partial<
  Pick<CustomDiagnosticCheck, 'labelEn' | 'labelMy' | 'enabled' | 'cambridgeFocus'>
>

export interface DataContextValue {
  schools: School[]
  students: Student[]
  sessions: SessionLog[]
  /** Active (non-deleted) teacher-authored Tier 3 checks */
  customDiagnostics: CustomDiagnosticCheck[]
  addCustomDiagnostic: (input: CustomDiagnosticInput) => Promise<CustomDiagnosticCheck>
  updateCustomDiagnostic: (id: string, patch: CustomDiagnosticPatch) => Promise<void>
  deleteCustomDiagnostic: (id: string) => Promise<void>
  /** Active (non-deleted) vocabulary entries deduped by normalizedKey */
  vocabBank: VocabEntry[]
  /** Add or merge a vocabulary entry deduped by normalizedKey */
  addVocabEntry: (input: VocabEntryInput) => Promise<VocabEntry>
  updateVocabEntry: (
    id: string,
    patch: Partial<Pick<VocabEntry, 'term' | 'meaning' | 'example' | 'studentIds'>>,
  ) => Promise<void>
  deleteVocabEntry: (id: string) => Promise<void>
  attachVocabStudent: (id: string, studentId: string) => Promise<void>
  detachVocabStudent: (id: string, studentId: string) => Promise<void>
  /** Merge a session's vocabulary into the combined bank for one or more learners */
  saveSessionVocabulary: (
    items: SessionVocabItem[],
    studentIds: string[],
    sessionId?: string,
  ) => Promise<void>
  /** Permanently remove the signed-in cloud notebook + Firebase Auth account */
  deleteAccount: () => Promise<void>
  status: DataStatus
  /** Where data is being read from and saved to right now */
  backend: Backend
  /** True when VITE_FIREBASE_* credentials are present in the build */
  cloudConfigured: boolean
  /** True once Firebase Auth has checked for a restored session (or instant in guest-only builds) */
  authReady: boolean
  /** True while the signed-in user's users/{uid} profile is loading */
  profileLoading: boolean
  /** True when a signed-in account still needs its "Create your profile" step */
  needsProfile: boolean
  /** Lightweight summary of the Firebase Auth user (no credentials) */
  authUser: AuthUserSummary | null
  /** Cloud profile stored at users/{uid} */
  cloudProfile: CloudProfile | null
  /** Explicit sync state: signed-out (guest) · syncing · synced · offline · error */
  syncStatus: SyncStatus
  /** Actionable cloud/auth problem when sync is offline or errored */
  syncIssue: FirebaseDiagnostic | null
  /** Last successful Firestore server confirmation */
  lastSyncedAt: string | null
  /** Browser connectivity flag */
  online: boolean
  /** Pending local-vs-cloud conflict waiting for the user's choice */
  conflict: SyncConflict | null
  /** True while a conflict choice is being applied to Firestore */
  conflictBusy: boolean
  /** Resolve a local/cloud conflict without silently overwriting either side */
  resolveConflict: (choice: ConflictChoice) => Promise<void>
  /** Create the signed-in account's users/{uid} profile */
  createCloudProfile: (input: ProfileInput) => Promise<void>
  /** Update the signed-in account's users/{uid} profile */
  updateCloudProfile: (patch: Partial<ProfileInput>) => Promise<void>
  /** Real Firebase Auth actions */
  signUpEmail: (email: string, password: string) => Promise<void>
  signInEmail: (email: string, password: string) => Promise<void>
  signInGoogle: () => Promise<void>
  signOutUser: () => Promise<void>
  /** Verify auth/Firestore now and reconnect listeners if needed */
  syncNow: () => Promise<SyncNowResult>
  /** Download the full notebook as a JSON backup */
  exportBackup: () => ExportBackupResult
  /** Set when cloud sync was unavailable or a guest notebook was moved */
  notice: string | null
  dismissNotice: () => void
  addStudent: (input: NewStudentInput) => Promise<Student>
  updateStudent: (id: string, patch: Partial<Omit<Student, 'id'>>) => Promise<void>
  addSession: (input: NewSessionInput, id?: string) => Promise<SessionLog>
  /** Remove one session from Firestore + state; resolves with the deleted record. */
  deleteSession: (id: string) => Promise<SessionLog | null>
  /** Put a deleted session back (same id) so undo is lossless. */
  restoreSession: (session: SessionLog) => Promise<void>
  /** Patch a session (e.g. post-class reflection) and sync the change. */
  updateSession: (id: string, patch: Partial<Omit<SessionLog, 'id'>>) => Promise<void>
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
  /** Full payload (used for local writes and fallback). */
  payload: Record<string, unknown>
  /** Cloud payload without whole-map tombstone replacements. */
  cloudPayload: Record<string, unknown>
  /** Per-tombstone field-path updates so concurrent edits accumulate safely. */
  tombstoneUpdates: Record<string, unknown>
  localPatch: Record<string, unknown>
}

function withOwnerId(fb: FirebaseServices, data: Record<string, unknown>): Record<string, unknown> {
  const uid = fb.auth.currentUser?.uid
  return uid ? { ...data, ownerId: uid } : data
}

const SAFE_FIELD_KEY = /^[A-Za-z0-9_-]+$/

/**
 * Firestore writes merge top-level fields shallowly, so replacing the whole
 * tombstone map would drop deletions made on another device. Apply tombstone
 * changes as individual nested field paths instead; only fall back to the map
 * when an imported id contains characters that cannot be a field path.
 */
function buildTombstoneUpdates(
  field: string,
  before: Record<string, string> | undefined,
  after: Record<string, string> | undefined,
): { updates: Record<string, unknown>; fallback: boolean } {
  const previous = before ?? {}
  const next = after ?? {}
  const keys = new Set([...Object.keys(previous), ...Object.keys(next)])
  if ([...keys].some((key) => !SAFE_FIELD_KEY.test(key))) {
    return { updates: {}, fallback: true }
  }
  const updates: Record<string, unknown> = {}
  keys.forEach((key) => {
    if (previous[key] === next[key]) return
    updates[`${field}.${key}`] = key in next ? next[key] : deleteField()
  })
  return { updates, fallback: false }
}

function reconcileStudentTombstones(student: Student): Student {
  const homework = filterTombstonedItems(student.homework, student.homeworkTombstones)
  const exams = filterTombstonedItems(student.exams, student.examTombstones)
  if (homework === student.homework && exams === student.exams) return student

  const next: Student = { ...student }
  if (homework !== student.homework) {
    if (homework && homework.length > 0) next.homework = homework
    else delete next.homework
  }
  if (exams !== student.exams) {
    if (exams && exams.length > 0) next.exams = exams
    else delete next.exams
  }
  return next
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
    'examInterval',
    'examMilestoneResetDate',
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
    const incomingHomework = (patch.homework ?? []).filter((item) => item.deleted !== true)
    const combinedTombstones = mergeTombstones(
      existing?.homeworkTombstones,
      patch.homeworkTombstones,
    )
    const merged = mergeTimestampedItems<HomeworkRecord>(
      existing?.homework,
      incomingHomework,
      combinedTombstones,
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

  const cloudPayload: Record<string, unknown> = { ...payload }
  const tombstoneUpdates: Record<string, unknown> = {}
  const applyTombstoneField = (
    field: 'homeworkTombstones' | 'examTombstones',
  ) => {
    if (!(field in payload)) return
    delete cloudPayload[field]
    const after = localPatch[field] as Record<string, string> | undefined
    const built = buildTombstoneUpdates(field, existing?.[field], after)
    if (built.fallback) {
      cloudPayload[field] = payload[field]
    } else {
      Object.assign(tombstoneUpdates, built.updates)
    }
  }
  applyTombstoneField('homeworkTombstones')
  applyTombstoneField('examTombstones')

  return { payload, cloudPayload, tombstoneUpdates, localPatch }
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
  const bootLocal = useMemo(() => loadLocalData(), [])

  const [backend, setBackend] = useState<Backend>('local')
  const [status, setStatus] = useState<DataStatus>('ready')
  const [authReady, setAuthReady] = useState<boolean>(!cloudConfigured)
  const [authUser, setAuthUser] = useState<AuthUserSummary | null>(null)
  const [profileLoading, setProfileLoading] = useState(false)
  const [needsProfile, setNeedsProfile] = useState(false)
  const [cloudProfile, setCloudProfile] = useState<CloudProfile | null>(null)
  const [schools, setSchools] = useState<School[]>(bootLocal.schools)
  const [students, setStudents] = useState<Student[]>(bootLocal.students)
  const [sessions, setSessions] = useState<SessionLog[]>(bootLocal.sessions)
  const [customDiagnostics, setCustomDiagnostics] = useState<CustomDiagnosticCheck[]>(
    bootLocal.customDiagnostics,
  )
  const [vocabBank, setVocabBank] = useState<VocabEntry[]>(bootLocal.vocabBank)
  const [notice, setNotice] = useState<string | null>(null)
  const [syncState, setSyncState] = useState<SyncStatus>('signed-out')
  const [syncIssue, setSyncIssue] = useState<FirebaseDiagnostic | null>(null)
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null)
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  )
  const [cloudRetryToken, setCloudRetryToken] = useState(0)
  const [conflict, setConflict] = useState<SyncConflict | null>(null)
  const [conflictBusy, setConflictBusy] = useState(false)

  const backendRef = useRef<Backend>('local')
  const schoolsRef = useRef<School[]>(schools)
  const studentsRef = useRef<Student[]>(students)
  const sessionsRef = useRef<SessionLog[]>(sessions)
  const customDiagnosticsRef = useRef<CustomDiagnosticCheck[]>(customDiagnostics)
  const vocabBankRef = useRef<VocabEntry[]>(vocabBank)
  const guestEngagedRef = useRef<boolean>(hasStoredGuestData())
  const cloudUidRef = useRef<string | null>(null)
  const conflictContextRef = useRef<{
    token: symbol
    resolve: (choice: ConflictChoice) => Promise<void>
  } | null>(null)

  useEffect(() => {
    backendRef.current = backend
  }, [backend])
  useEffect(() => {
    schoolsRef.current = schools
  }, [schools])
  useEffect(() => {
    studentsRef.current = students
  }, [students])
  useEffect(() => {
    sessionsRef.current = sessions
  }, [sessions])
  useEffect(() => {
    customDiagnosticsRef.current = customDiagnostics
  }, [customDiagnostics])
  useEffect(() => {
    vocabBankRef.current = vocabBank
  }, [vocabBank])

  const markGuestTouched = useCallback(() => {
    if (backendRef.current === 'local') guestEngagedRef.current = true
  }, [])

  const hasAuthUser = Boolean(authUser)
  const canSyncCloud = Boolean(authUser && cloudProfile && !needsProfile && !profileLoading)

  /* ------------------------------ Firebase Auth ---------------------------- */
  useEffect(() => {
    if (!cloudConfigured) {
      setAuthReady(true)
      return
    }
    let fb: FirebaseServices | null = null
    try {
      fb = getFirebase()
    } catch (error) {
      const issue = diagnoseFirebaseError(error)
      console.error(
        `SayarLog: could not start Firebase Auth [${issue.code}]: ${issue.message}${issue.hint ? ` — ${issue.hint}` : ''}`,
        error,
      )
      setAuthReady(true)
      setSyncIssue(issue)
      return
    }
    if (!fb) {
      setAuthReady(true)
      return
    }
    const activeFb = fb
    let cancelled = false
    const unsubscribe = onAuthStateChanged(
      activeFb.auth,
      (user) => {
        if (cancelled) return
        setAuthReady(true)
        if (!user) {
          setAuthUser(null)
          return
        }
        setAuthUser({
          uid: user.uid,
          email: user.email ?? '',
          displayName: user.displayName ?? '',
          photoURL: user.photoURL ?? '',
        })
      },
      (error) => {
        if (cancelled) return
        const issue = diagnoseFirebaseError(error)
        console.error(
          `SayarLog: Firebase Auth state listener failed [${issue.code}]: ${issue.message}${issue.hint ? ` — ${issue.hint}` : ''}`,
          error,
        )
        setAuthReady(true)
        setSyncIssue(issue)
      },
    )
    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [cloudConfigured])

  /* --------------------- Cloud profile at users/{uid} ---------------------- */
  useEffect(() => {
    const uid = authUser?.uid
    if (!uid) {
      setCloudProfile(null)
      setNeedsProfile(false)
      setProfileLoading(false)
      return
    }
    let cancelled = false
    setProfileLoading(true)
    setNeedsProfile(false)

    const fallback = {
      displayName: authUser?.displayName ?? '',
      email: authUser?.email ?? '',
      photoURL: authUser?.photoURL ?? '',
    }

    const loadProfile = async () => {
      try {
        const fb = getFirebase()
        if (!fb) throw new Error('Firebase is not configured.')
        const snapshot = await getDoc(doc(fb.db, 'users', uid))
        if (cancelled) return
        if (snapshot.exists()) {
          setCloudProfile(
            normalizeProfile(snapshot.data() as Record<string, unknown>, fallback),
          )
          setNeedsProfile(false)
        } else {
          setCloudProfile(null)
          setNeedsProfile(true)
        }
      } catch (error) {
        if (cancelled) return
        const issue = diagnoseFirebaseError(error)
        console.error(
          `SayarLog: could not load the cloud profile [${issue.code}]: ${issue.message}${issue.hint ? ` — ${issue.hint}` : ''}`,
          error,
        )
        const browserOffline = typeof navigator !== 'undefined' && !navigator.onLine
        const offline =
          browserOffline ||
          issue.code === 'auth/network-request-failed' ||
          issue.code === 'network/offline' ||
          issue.code === 'unavailable'
        if (offline) {
          // Signed-in offline sessions keep working from the local Firestore cache.
          setCloudProfile(normalizeProfile(undefined, fallback))
          setNeedsProfile(false)
        } else {
          setCloudProfile(null)
          setNeedsProfile(true)
          setSyncIssue(issue)
          setNotice(`${issue.message} ${issue.hint}`)
        }
      } finally {
        if (!cancelled) setProfileLoading(false)
      }
    }
    void loadProfile()
    return () => {
      cancelled = true
    }
    // Only reload when the account UID changes; profile edits update state directly.
  }, [authUser?.uid, cloudConfigured])

  /* ------------------- Restore Guest mode when signed out ------------------ */
  useEffect(() => {
    if (!authReady) return
    if (canSyncCloud) return
    if (profileLoading) return

    if (hasAuthUser) {
      if (!needsProfile) {
        // Profile is still loading — keep the current view calm and wait.
        setSyncState('syncing')
        return
      }
      // Keep the guest notebook available behind the "Create your profile" step.
      if (backendRef.current !== 'local') {
        const local = loadLocalData()
        guestEngagedRef.current = hasStoredGuestData()
        setSchools(local.schools)
        setStudents(local.students)
        setSessions(local.sessions)
        setCustomDiagnostics(local.customDiagnostics)
        setVocabBank(local.vocabBank)
        backendRef.current = 'local'
        setBackend('local')
      }
      setStatus('ready')
      setSyncState('syncing')
      setLastSyncedAt(null)
      setConflict(null)
      setSyncIssue(null)
      return
    }

    // Signed out → clean Guest mode backed by this device's localStorage.
    const local = loadLocalData()
    guestEngagedRef.current = hasStoredGuestData()
    backendRef.current = 'local'
    setBackend('local')
    setStatus('ready')
    setSchools(local.schools)
    setStudents(local.students)
    setSessions(local.sessions)
    setCustomDiagnostics(local.customDiagnostics)
    setVocabBank(local.vocabBank)
    setCloudProfile(null)
    setNeedsProfile(false)
    setSyncState('signed-out')
    setSyncIssue(null)
    setLastSyncedAt(null)
    setConflict(null)
    setConflictBusy(false)
  }, [authReady, canSyncCloud, profileLoading, hasAuthUser, needsProfile])

  /* ---------------------------- Guest persistence -------------------------- */
  useEffect(() => {
    if (backend !== 'local' || status !== 'ready') return
    if (!guestEngagedRef.current) return
    saveGuestData({
      schools,
      students,
      sessions,
      customDiagnostics,
      vocabBank,
    })
  }, [
    backend,
    status,
    schools,
    students,
    sessions,
    customDiagnostics,
    vocabBank,
  ])

  /* ---------------------------- online / offline --------------------------- */
  useEffect(() => {
    if (typeof window === 'undefined') return
    const handleOnline = () => {
      setOnline(true)
      if (!cloudUidRef.current) return
      setSyncState((previous) =>
        previous === 'offline' || previous === 'error' ? 'syncing' : previous,
      )
      setSyncIssue((previous) =>
        previous &&
        (previous.code === 'network/offline' ||
          previous.code === 'auth/network-request-failed' ||
          previous.code === 'unavailable')
          ? null
          : previous,
      )
      if (backendRef.current !== 'cloud') {
        setCloudRetryToken((token) => token + 1)
      }
    }
    const handleOffline = () => {
      setOnline(false)
      if (!cloudUidRef.current) return
      setSyncState('offline')
      setSyncIssue(offlineDiagnostic())
    }
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  /* ------- Signed-in Firestore realtime listeners + sync resolution ------- */
  useEffect(() => {
    const uid = authUser?.uid
    if (!canSyncCloud || !uid) return

    let fb: FirebaseServices | null = null
    try {
      fb = getFirebase()
    } catch (error) {
      const issue = diagnoseFirebaseError(error)
      console.error(
        `SayarLog: could not start Firestore sync [${issue.code}]: ${issue.message}${issue.hint ? ` — ${issue.hint}` : ''}`,
        error,
      )
      setSyncState('error')
      setSyncIssue(issue)
      setNotice(`${issue.message} ${issue.hint}`)
      return
    }
    if (!fb) {
      const issue = missingFirebaseConfigDiagnostic()
      console.error(`SayarLog: [${issue.code}] ${issue.message} ${issue.hint}`)
      setSyncState('error')
      setSyncIssue(issue)
      setNotice(`${issue.message} ${issue.hint}`)
      return
    }

    const activeFb = fb
    cloudUidRef.current = uid

    let cancelled = false
    let resolved = false
    let applying = false
    let conflictOpen = false
    const token = Symbol('cloud-sync')
    const unsubscribers: Array<() => void> = []

    const latest: MigratableData = { groups: [], students: [], sessions: [] }
    let latestCustom: CustomDiagnosticCheck[] = []
    let customLoaded = false
    let latestVocab: VocabEntry[] = []
    let vocabLoaded = false
    let vocabNet = { fromCache: false, pending: false }
    const assignedStudentCodes = new Map<string, string>()
    const pendingStudentCodeWrites = new Map<string, string>()
    const inFlightStudentCodeIds = new Set<string>()
    // Each student is backfilled at most once per sync session, even if a
    // write fails or a metadata-only snapshot replays the old document.
    const attemptedStudentCodeIds = new Set<string>()
    let flushingStudentCodes = false
    const loaded = { schools: false, students: false, sessions: false, user: false }
    const net: Record<CloudCollectionKey | 'user', { fromCache: boolean; pending: boolean }> = {
      schools: { fromCache: false, pending: false },
      students: { fromCache: false, pending: false },
      sessions: { fromCache: false, pending: false },
      user: { fromCache: false, pending: false },
    }
    let customNet = { fromCache: false, pending: false }

    const guestData: LocalData =
      backendRef.current === 'local'
        ? {
            schools: schoolsRef.current,
            students: studentsRef.current,
            sessions: sessionsRef.current,
            customDiagnostics: customDiagnosticsRef.current,
            vocabBank: vocabBankRef.current,
          }
        : loadLocalData()
    const guestEngagedAtStart = guestEngagedRef.current

    const getCloudData = (): LocalData => ({
      ...dataFromMigratable(latest),
      customDiagnostics: latestCustom,
      vocabBank: latestVocab,
    })

    const applyData = (data: LocalData) => {
      setSchools(data.schools)
      setStudents(data.students)
      setSessions(data.sessions)
      setCustomDiagnostics(data.customDiagnostics)
      setVocabBank(data.vocabBank)
    }
    const applyCloud = () => applyData(getCloudData())

    const flushStudentCodeWrites = () => {
      if (cancelled || flushingStudentCodes) return
      if (!resolved || applying || conflictOpen) return
      const entries = [...pendingStudentCodeWrites.entries()].filter(
        ([id]) => !inFlightStudentCodeIds.has(id),
      )
      if (entries.length === 0) return
      flushingStudentCodes = true
      void (async () => {
        try {
          for (const [id, code] of entries) {
            if (cancelled) return
            inFlightStudentCodeIds.add(id)
            try {
              await updateDoc(doc(activeFb.db, 'students', id), { studentCode: code })
              if (pendingStudentCodeWrites.get(id) === code) {
                pendingStudentCodeWrites.delete(id)
              }
            } catch (error) {
              console.error(
                `SayarLog: could not persist studentCode "${code}" for student "${id}".`,
                error,
              )
              if (pendingStudentCodeWrites.get(id) === code) {
                pendingStudentCodeWrites.delete(id)
              }
            } finally {
              inFlightStudentCodeIds.delete(id)
            }
          }
        } finally {
          flushingStudentCodes = false
          if (!cancelled) {
            applyCloud()
            flushStudentCodeWrites()
          }
        }
      })()
    }

    const detach = () => {
      unsubscribers.splice(0).forEach((unsubscribe) => unsubscribe())
    }

    const refreshSyncState = () => {
      if (cancelled) return
      const browserOffline = typeof navigator !== 'undefined' && !navigator.onLine
      if (browserOffline) {
        setSyncState('offline')
        setSyncIssue(offlineDiagnostic())
        return
      }
      if (conflictOpen || applying) {
        setSyncState('syncing')
        return
      }
      const allLoaded =
        loaded.schools &&
        loaded.students &&
        loaded.sessions &&
        loaded.user &&
        customLoaded &&
        vocabLoaded
      const anyFromCache =
        net.schools.fromCache ||
        net.students.fromCache ||
        net.sessions.fromCache ||
        net.user.fromCache ||
        customNet.fromCache ||
        vocabNet.fromCache
      const anyPending =
        net.schools.pending ||
        net.students.pending ||
        net.sessions.pending ||
        net.user.pending ||
        customNet.pending ||
        vocabNet.pending
      if (!allLoaded) {
        setSyncState('syncing')
        return
      }
      if (anyPending || anyFromCache) {
        setSyncState('syncing')
        return
      }
      setSyncState('synced')
      setSyncIssue(null)
      setLastSyncedAt(new Date().toISOString())
    }

    const handleSnapshotError = (error: unknown) => {
      if (cancelled) return
      const issue = diagnoseFirebaseError(error)
      console.error(
        `SayarLog: Firestore listener failed [${issue.code}]: ${issue.message}${issue.hint ? ` — ${issue.hint}` : ''}`,
        error,
      )
      const browserOffline = typeof navigator !== 'undefined' && !navigator.onLine
      const offline =
        browserOffline ||
        issue.code === 'auth/network-request-failed' ||
        issue.code === 'network/offline' ||
        issue.code === 'unavailable'
      if (offline) {
        setSyncState('offline')
        setSyncIssue(offlineDiagnostic())
        return
      }
      setSyncState('error')
      setSyncIssue(issue)
      setNotice(`${issue.message} ${issue.hint}`)
    }

    const performUpload = async (
      source: LocalData,
      deleteCandidates: Partial<Record<string, string[]>>,
    ) => {
      applying = true
      setSyncState('syncing')
      setSyncIssue(null)
      try {
        const prepared = prepareForCloudUpload(source, existingCloudIdsFrom(getCloudData()))
        pendingStudentCodeWrites.clear()
        assignedStudentCodes.clear()
        await uploadDataToCloud(activeFb, uid, prepared, deleteCandidates)
        clearGuestStorage()
        guestEngagedRef.current = false
        resolved = true
        conflictOpen = false
        conflictContextRef.current = null
        backendRef.current = 'cloud'
        setBackend('cloud')
        setStatus('ready')
        setConflict(null)
        applyData(prepared)
      } finally {
        applying = false
      }
      refreshSyncState()
    }

    const finishWithCloud = (noticeText?: string) => {
      clearGuestStorage()
      guestEngagedRef.current = false
      resolved = true
      conflictOpen = false
      conflictContextRef.current = null
      backendRef.current = 'cloud'
      setBackend('cloud')
      setStatus('ready')
      setConflict(null)
      applyCloud()
      flushStudentCodeWrites()
      if (noticeText) setNotice(noticeText)
      refreshSyncState()
    }

    const failSync = (error: unknown, prefix?: string) => {
      if (cancelled) return
      const issue = diagnoseFirebaseError(error)
      console.error(
        `SayarLog: cloud sync operation failed [${issue.code}]: ${issue.message}${issue.hint ? ` — ${issue.hint}` : ''}`,
        error,
      )
      const browserOffline = typeof navigator !== 'undefined' && !navigator.onLine
      const offline =
        browserOffline ||
        issue.code === 'auth/network-request-failed' ||
        issue.code === 'network/offline' ||
        issue.code === 'unavailable'
      setSyncState(offline ? 'offline' : 'error')
      setSyncIssue(offline ? offlineDiagnostic() : issue)
      const finalIssue = offline ? offlineDiagnostic() : issue
      setNotice(
        `${prefix ? `${prefix} ` : ''}${finalIssue.message} ${finalIssue.hint}`,
      )
    }

    const maybeInitialDecision = () => {
      if (cancelled || resolved || applying || conflictOpen) return
      if (
        !loaded.schools ||
        !loaded.students ||
        !loaded.sessions ||
        !customLoaded ||
        !vocabLoaded
      ) return

      const serverConfirmed =
        !net.schools.fromCache &&
        !net.students.fromCache &&
        !net.sessions.fromCache &&
        !customNet.fromCache &&
        !vocabNet.fromCache

      if (!serverConfirmed) {
        // Offline cache is still safe to display for an already-synced account.
        if (!guestEngagedAtStart) {
          resolved = true
          backendRef.current = 'cloud'
          setBackend('cloud')
          setStatus('ready')
          applyCloud()
          refreshSyncState()
        }
        return
      }

      const cloudData = getCloudData()
      const cloudCounts = dataCounts(cloudData)
      const localCounts = guestEngagedAtStart
        ? dataCounts(guestData)
        : { groups: 0, students: 0, sessions: 0 }
      const cloudEmpty =
        totalCount(cloudCounts) === 0 &&
        cloudData.customDiagnostics.filter((entry) => !entry.deleted).length === 0 &&
        cloudData.vocabBank.filter((entry) => !entry.deleted).length === 0
      const localEmpty =
        totalCount(localCounts) === 0 &&
        (guestEngagedAtStart
          ? guestData.customDiagnostics.filter((entry) => !entry.deleted).length === 0 &&
            guestData.vocabBank.filter((entry) => !entry.deleted).length === 0
          : true)

      if (localEmpty) {
        if (cloudEmpty) {
          const source: LocalData = guestEngagedAtStart
            ? guestData
            : { ...createSeedData(), customDiagnostics: [], ...emptyVocabBank() }
          void performUpload(source, {}).catch((error) => failSync(error))
          return
        }
        finishWithCloud(MY_COPY.account.notices.cloudLoaded.en)
        return
      }

      if (cloudEmpty) {
        void performUpload(guestData, {})
          .then(() => {
            if (!cancelled) setNotice(MY_COPY.account.notices.movedGuest.en)
          })
          .catch((error) => failSync(error))
        return
      }

      // Both this device and the cloud account have records — never overwrite silently.
      conflictOpen = true
      setConflict({ local: localCounts, cloud: cloudCounts })
      conflictContextRef.current = {
        token,
        resolve: async (choice) => {
          if (cancelled) return
          try {
            if (choice === 'cloud') {
              finishWithCloud(MY_COPY.account.notices.keptCloud.en)
              return
            }
            const cloudDataNow = getCloudData()
            if (choice === 'device') {
              await performUpload(guestData, idsForCollections(cloudDataNow))
              if (!cancelled) setNotice(MY_COPY.account.notices.keptDevice.en)
              return
            }
            const merged = mergeLocalAndCloud(guestData, cloudDataNow)
            await performUpload(merged, {})
            if (!cancelled) setNotice(MY_COPY.account.notices.mergedBoth.en)
          } catch (error) {
            applying = false
            failSync(error, 'Could not apply your choice.')
            throw error
          }
        },
      }
      setSyncState('syncing')
    }

    const subscribeCollection = (
      name: string,
      key: CloudCollectionKey,
      read: (snapshot: QuerySnapshot<DocumentData>) => void,
    ) => {
      const reference = query(
        collection(activeFb.db, name),
        where('ownerId', '==', uid),
      )
      const unsubscribe = onSnapshot(
        reference,
        { includeMetadataChanges: true },
        (snapshot) => {
          if (cancelled) return
          // includeMetadataChanges emits metadata-only snapshots (e.g. pending
          // write transitions). Never re-run data reads/backfills for those.
          const metadataOnly = loaded[key] && snapshot.docChanges().length === 0
          const dataChanged = !loaded[key] || snapshot.docChanges().length > 0
          loaded[key] = true
          net[key] = {
            fromCache: snapshot.metadata.fromCache,
            pending: snapshot.metadata.hasPendingWrites,
          }
          if (dataChanged && !metadataOnly) read(snapshot)
          if (loaded.schools && loaded.students && loaded.sessions && customLoaded && vocabLoaded) {
            setStatus('ready')
          }
          if (conflictOpen) {
            setConflict((previous) =>
              previous ? { ...previous, cloud: dataCounts(getCloudData()) } : previous,
            )
          }
          maybeInitialDecision()
          if (
            resolved &&
            !applying &&
            !conflictOpen &&
            loaded.schools &&
            loaded.students &&
            loaded.sessions &&
            customLoaded &&
            vocabLoaded
          ) {
            applyCloud()
            flushStudentCodeWrites()
          }
          refreshSyncState()
        },
        (error) => handleSnapshotError(error),
      )
      unsubscribers.push(unsubscribe)
    }

    subscribeCollection(SCHOOLS_COLLECTION, 'schools', (snapshot) => {
      latest.groups = snapshot.docs.map((entry) => ({
        ...(entry.data() as Record<string, unknown>),
        id: entry.id,
      }))
    })
    subscribeCollection('students', 'students', (snapshot) => {
      const rawStudents: Array<Record<string, unknown> & { id: string }> =
        snapshot.docs.map((entry) => ({
          ...(entry.data() as Record<string, unknown>),
          id: entry.id,
        }))
      if (rawStudents.length === 0) {
        latest.students = []
        return
      }
      // Never start a backfill write from a snapshot that still contains
      // local pending writes; wait for the settled server snapshot instead.
      const canQueueBackfill = !snapshot.metadata.hasPendingWrites
      const usedUpper = new Set<string>()
      rawStudents.forEach((record) => {
        const code = normalizeStudentCode(record.studentCode)
        if (code) usedUpper.add(code.toUpperCase())
      })
      pendingStudentCodeWrites.forEach((code) => usedUpper.add(code.toUpperCase()))
      const backfilledStudents = rawStudents.map((record) => {
        const rawCode =
          typeof record.studentCode === 'string' ? record.studentCode.trim() : ''
        if (rawCode) return record
        let code = assignedStudentCodes.get(record.id)
        if (!code) {
          code = generateStudentCode(usedUpper)
          assignedStudentCodes.set(record.id, code)
        }
        if (
          canQueueBackfill &&
          !attemptedStudentCodeIds.has(record.id) &&
          !pendingStudentCodeWrites.has(record.id) &&
          !inFlightStudentCodeIds.has(record.id)
        ) {
          attemptedStudentCodeIds.add(record.id)
          pendingStudentCodeWrites.set(record.id, code)
        }
        usedUpper.add(code.toUpperCase())
        return { ...record, studentCode: code }
      })
      latest.students = backfilledStudents

      // Reflect assigned codes in the rendered student list immediately.
      const codeById = new Map<string, string>()
      for (const student of backfilledStudents) {
        const code = normalizeStudentCode(student.studentCode)
        if (code) codeById.set(student.id, code)
      }
      setStudents((previous) => {
        let changed = false
        const next = previous.map((student) => {
          const code = codeById.get(student.id)
          if (!code || normalizeStudentCode(student.studentCode)) return student
          changed = true
          return { ...student, studentCode: code }
        })
        return changed ? next : previous
      })

      if (pendingStudentCodeWrites.size > 0) flushStudentCodeWrites()
    })
    subscribeCollection('sessions', 'sessions', (snapshot) => {
      latest.sessions = snapshot.docs.map((entry) => ({
        ...(entry.data() as Record<string, unknown>),
        id: entry.id,
      }))
    })

    const customUnsubscribe = onSnapshot(
      collection(activeFb.db, 'users', uid, 'customDiagnostics'),
      { includeMetadataChanges: true },
      (snapshot) => {
        if (cancelled) return
        const dataChanged = !customLoaded || snapshot.docChanges().length > 0
        customLoaded = true
        customNet = {
          fromCache: snapshot.metadata.fromCache,
          pending: snapshot.metadata.hasPendingWrites,
        }
        if (dataChanged) {
          latestCustom = snapshot.docs.map((entry) => ({
            ...(entry.data() as Record<string, unknown>),
            id: entry.id,
          })) as unknown as CustomDiagnosticCheck[]
        }
        if (loaded.schools && loaded.students && loaded.sessions && customLoaded && vocabLoaded) {
          setStatus('ready')
        }
        maybeInitialDecision()
        if (
          resolved &&
          !applying &&
          !conflictOpen &&
          loaded.schools &&
          loaded.students &&
          loaded.sessions &&
          customLoaded &&
          vocabLoaded
        ) {
          applyCloud()
        }
        refreshSyncState()
      },
      (error) => handleSnapshotError(error),
    )
    unsubscribers.push(customUnsubscribe)

    const vocabUnsubscribe = onSnapshot(
      collection(activeFb.db, 'users', uid, 'vocabBank'),
      { includeMetadataChanges: true },
      (snapshot) => {
        if (cancelled) return
        const dataChanged = !vocabLoaded || snapshot.docChanges().length > 0
        vocabLoaded = true
        vocabNet = {
          fromCache: snapshot.metadata.fromCache,
          pending: snapshot.metadata.hasPendingWrites,
        }
        if (dataChanged) {
          latestVocab = normalizeVocabEntries(
            snapshot.docs.map((entry) => ({
              ...(entry.data() as Record<string, unknown>),
              id: entry.id,
            })),
          )
        }
        if (
          loaded.schools &&
          loaded.students &&
          loaded.sessions &&
          customLoaded &&
          vocabLoaded
        ) {
          setStatus('ready')
        }
        maybeInitialDecision()
        if (
          resolved &&
          !applying &&
          !conflictOpen &&
          loaded.schools &&
          loaded.students &&
          loaded.sessions &&
          customLoaded &&
          vocabLoaded
        ) {
          applyCloud()
        }
        refreshSyncState()
      },
      (error) => handleSnapshotError(error),
    )
    unsubscribers.push(vocabUnsubscribe)

    const userUnsubscribe = onSnapshot(
      doc(activeFb.db, 'users', uid),
      { includeMetadataChanges: true },
      (snapshot) => {
        if (cancelled) return
        loaded.user = true
        net.user = {
          fromCache: snapshot.metadata.fromCache,
          pending: snapshot.metadata.hasPendingWrites,
        }
        if (snapshot.exists()) {
          const next = normalizeProfile(snapshot.data() as Record<string, unknown>, {
            displayName: authUser?.displayName,
            email: authUser?.email,
            photoURL: authUser?.photoURL,
          })
          setCloudProfile((previous) => {
            if (previous && sameCloudProfile(previous, next)) return previous
            return next
          })
        }
        refreshSyncState()
      },
      (error) => handleSnapshotError(error),
    )
    unsubscribers.push(userUnsubscribe)

    return () => {
      cancelled = true
      detach()
      if (cloudUidRef.current === uid) cloudUidRef.current = null
      if (conflictContextRef.current?.token === token) {
        conflictContextRef.current = null
      }
    }
  }, [authUser?.uid, canSyncCloud, cloudRetryToken])

  /* ------------------------- Account & auth actions ------------------------ */
  const reportAuthFailure = useCallback((action: string, error: unknown): void => {
    const issue = diagnoseFirebaseError(error)
    console.error(
      `SayarLog: ${action} failed [${issue.code}]: ${issue.message}${issue.hint ? ` — ${issue.hint}` : ''}`,
      error,
    )
    setSyncState('error')
    setSyncIssue(issue)
    setNotice(`${issue.message} ${issue.hint}`)
  }, [])

  const signUpEmail = useCallback(async (email: string, password: string): Promise<void> => {
    try {
      await signUpEmailCloud(email.trim(), password)
    } catch (error) {
      reportAuthFailure('email sign-up', error)
      throw error
    }
  }, [reportAuthFailure])

  const signInEmail = useCallback(async (email: string, password: string): Promise<void> => {
    try {
      await signInEmailCloud(email.trim(), password)
    } catch (error) {
      reportAuthFailure('email sign-in', error)
      throw error
    }
  }, [reportAuthFailure])

  const signInGoogle = useCallback(async (): Promise<void> => {
    try {
      await signInGoogleCloud()
    } catch (error) {
      reportAuthFailure('Google sign-in', error)
      throw error
    }
  }, [reportAuthFailure])

  const signOutUser = useCallback(async (): Promise<void> => {
    try {
      await signOutCloud()
    } catch (error) {
      reportAuthFailure('sign-out', error)
      throw error
    }
  }, [reportAuthFailure])

  /* ---------------------- Custom Tier 3 Can-Do checks --------------------- */
  const addCustomDiagnostic = useCallback(
    async (input: CustomDiagnosticInput): Promise<CustomDiagnosticCheck> => {
      markGuestTouched()
      const labelEn = input.labelEn.replace(/\s+/g, ' ').trim().slice(0, 240)
      if (!labelEn) throw new Error('Write a short Can-Do statement first.')
      const labelMy = input.labelMy?.trim().slice(0, 240)
      const now = new Date().toISOString()
      const record: CustomDiagnosticCheck = {
        id: newId(),
        subskillId: input.subskillId,
        skill: input.skill,
        labelEn,
        ...(labelMy ? { labelMy } : {}),
        cambridgeFocus: input.cambridgeFocus ?? 'communicative',
        enabled: true,
        createdAt: now,
        updatedAt: now,
      }
      setCustomDiagnostics((previous) => [...previous, record])
      if (backendRef.current === 'cloud') {
        try {
          const fb = getFirebase()
          if (!fb) throw new Error('Firebase is not configured.')
          const uid = fb.auth.currentUser?.uid
          if (!uid) throw new Error('Not signed in.')
          const { id, ...data } = record
          await setDoc(
            doc(fb.db, 'users', uid, 'customDiagnostics', id),
            withOwnerId(fb, compact(data) as Record<string, unknown>),
          )
        } catch (error) {
          setCustomDiagnostics((previous) => previous.filter((entry) => entry.id !== record.id))
          throw error
        }
      }
      return record
    },
    [markGuestTouched],
  )

  const updateCustomDiagnostic = useCallback(
    async (id: string, patch: CustomDiagnosticPatch): Promise<void> => {
      markGuestTouched()
      const existing = customDiagnosticsRef.current.find((entry) => entry.id === id)
      if (!existing) throw new Error('That custom check no longer exists.')
      const next: CustomDiagnosticCheck = { ...existing, updatedAt: new Date().toISOString() }
      if ('labelEn' in patch) {
        const labelEn = (patch.labelEn ?? '').replace(/\s+/g, ' ').trim().slice(0, 240)
        if (!labelEn) throw new Error('Write a short Can-Do statement first.')
        next.labelEn = labelEn
      }
      if ('labelMy' in patch) {
        const labelMy = patch.labelMy?.trim().slice(0, 240)
        if (labelMy) next.labelMy = labelMy
        else delete next.labelMy
      }
      if ('enabled' in patch && typeof patch.enabled === 'boolean') {
        next.enabled = patch.enabled
      }
      if ('cambridgeFocus' in patch && patch.cambridgeFocus) {
        next.cambridgeFocus = patch.cambridgeFocus
      }
      setCustomDiagnostics((previous) =>
        previous.map((entry) => (entry.id === id ? next : entry)),
      )
      if (backendRef.current === 'cloud') {
        try {
          const fb = getFirebase()
          if (!fb) throw new Error('Firebase is not configured.')
          const uid = fb.auth.currentUser?.uid
          if (!uid) throw new Error('Not signed in.')
          const { id: recordId, ...data } = next
          await setDoc(
            doc(fb.db, 'users', uid, 'customDiagnostics', recordId),
            withOwnerId(fb, compact(data) as Record<string, unknown>),
          )
        } catch (error) {
          setCustomDiagnostics((previous) =>
            previous.map((entry) => (entry.id === id ? existing : entry)),
          )
          throw error
        }
      }
    },
    [markGuestTouched],
  )

  const deleteCustomDiagnostic = useCallback(
    async (id: string): Promise<void> => {
      markGuestTouched()
      const existing = customDiagnosticsRef.current.find((entry) => entry.id === id)
      if (!existing) return
      const next: CustomDiagnosticCheck = {
        ...existing,
        enabled: false,
        deleted: true,
        updatedAt: new Date().toISOString(),
      }
      setCustomDiagnostics((previous) =>
        previous.map((entry) => (entry.id === id ? next : entry)),
      )
      if (backendRef.current === 'cloud') {
        try {
          const fb = getFirebase()
          if (!fb) throw new Error('Firebase is not configured.')
          const uid = fb.auth.currentUser?.uid
          if (!uid) throw new Error('Not signed in.')
          const { id: recordId, ...data } = next
          await setDoc(
            doc(fb.db, 'users', uid, 'customDiagnostics', recordId),
            withOwnerId(fb, compact(data) as Record<string, unknown>),
          )
        } catch (error) {
          setCustomDiagnostics((previous) =>
            previous.map((entry) => (entry.id === id ? existing : entry)),
          )
          throw error
        }
      }
    },
    [markGuestTouched],
  )

  /* --------------------------- Vocabulary bank ---------------------------- */
  const commitVocab = useCallback((next: VocabEntry[]) => {
    vocabBankRef.current = next
    setVocabBank(next)
  }, [])

  const writeVocabCloud = useCallback(async (record: VocabEntry) => {
    if (backendRef.current !== 'cloud') return
    const fb = getFirebase()
    if (!fb) throw new Error('Firebase is not configured.')
    const uid = fb.auth.currentUser?.uid
    if (!uid) throw new Error('Not signed in.')
    const { id, ...data } = record
    await setDoc(
      doc(fb.db, 'users', uid, 'vocabBank', id),
      withOwnerId(fb, compact(data) as Record<string, unknown>),
      { merge: true },
    )
  }, [])

  const addVocabEntry = useCallback(
    async (input: VocabEntryInput): Promise<VocabEntry> => {
      markGuestTouched()
      const term = input.term.replace(/\s+/g, ' ').trim().slice(0, 240)
      const meaning = input.meaning.trim().slice(0, 600)
      if (!term) throw new Error('Add a word or phrase first.')
      const normalizedKey = normalizeVocabKey(term)
      const now = new Date().toISOString()
      const incomingStudents = [...new Set((input.studentIds ?? []).filter(Boolean))]
      const incomingSessions = [...new Set((input.sessionIds ?? []).filter(Boolean))]
      const active = vocabBankRef.current
      const duplicate = active.find(
        (entry) =>
          entry.deleted !== true &&
          (entry.normalizedKey || normalizeVocabKey(entry.term)) === normalizedKey,
      )
      if (duplicate) {
        const record: VocabEntry = {
          ...duplicate,
          term: term || duplicate.term,
          meaning: meaning || duplicate.meaning,
          normalizedKey,
          ...(input.example?.trim()
            ? { example: input.example.trim().slice(0, 600) }
            : {}),
          studentIds: [...new Set([...(duplicate.studentIds ?? []), ...incomingStudents])],
          ...(incomingSessions.length > 0 || (duplicate.sessionIds?.length ?? 0) > 0
            ? {
                sessionIds: [
                  ...new Set([...(duplicate.sessionIds ?? []), ...incomingSessions]),
                ],
              }
            : {}),
          updatedAt: nextIsoTimestamp(duplicate.updatedAt ?? duplicate.createdAt ?? now),
        }
        const previous = active
        commitVocab([...active.filter((entry) => entry.id !== duplicate.id), record])
        try {
          await writeVocabCloud(record)
        } catch (error) {
          commitVocab(previous)
          throw error
        }
        return record
      }
      const record: VocabEntry = {
        id: newId(),
        term,
        meaning,
        normalizedKey,
        ...(input.example?.trim() ? { example: input.example.trim().slice(0, 600) } : {}),
        studentIds: incomingStudents,
        ...(incomingSessions.length > 0 ? { sessionIds: incomingSessions } : {}),
        createdAt: now,
        updatedAt: now,
      }
      const previous = active
      commitVocab([...active.filter((entry) => entry.id !== record.id), record])
      try {
        await writeVocabCloud(record)
      } catch (error) {
        commitVocab(previous)
        throw error
      }
      return record
    },
    [commitVocab, markGuestTouched, writeVocabCloud],
  )

  const updateVocabEntry = useCallback(
    async (
      id: string,
      patch: Partial<Pick<VocabEntry, 'term' | 'meaning' | 'example' | 'studentIds'>>,
    ): Promise<void> => {
      markGuestTouched()
      const previous = vocabBankRef.current
      const existing = previous.find((entry) => entry.id === id)
      if (!existing) throw new Error('That vocabulary entry no longer exists.')
      const term =
        patch.term !== undefined
          ? patch.term.replace(/\s+/g, ' ').trim().slice(0, 240)
          : existing.term
      if (!term) throw new Error('Add a word or phrase first.')
      const next: VocabEntry = {
        ...existing,
        term,
        meaning:
          patch.meaning !== undefined ? patch.meaning.trim().slice(0, 600) : existing.meaning,
        normalizedKey: normalizeVocabKey(term),
        updatedAt: nextIsoTimestamp(
          existing.updatedAt ?? existing.createdAt ?? new Date().toISOString(),
        ),
      }
      if (patch.example !== undefined) {
        const example = patch.example.trim().slice(0, 600)
        if (example) next.example = example
        else delete next.example
      }
      if (patch.studentIds !== undefined) {
        next.studentIds = [...new Set(patch.studentIds.filter(Boolean))]
      }
      commitVocab(previous.map((entry) => (entry.id === id ? next : entry)))
      try {
        await writeVocabCloud(next)
      } catch (error) {
        commitVocab(previous)
        throw error
      }
    },
    [commitVocab, markGuestTouched, writeVocabCloud],
  )

  const deleteVocabEntry = useCallback(
    async (id: string): Promise<void> => {
      markGuestTouched()
      const previous = vocabBankRef.current
      const existing = previous.find((entry) => entry.id === id)
      if (!existing) return
      const next: VocabEntry = {
        ...existing,
        deleted: true,
        updatedAt: nextIsoTimestamp(
          existing.updatedAt ?? existing.createdAt ?? new Date().toISOString(),
        ),
      }
      commitVocab(previous.map((entry) => (entry.id === id ? next : entry)))
      try {
        await writeVocabCloud(next)
      } catch (error) {
        commitVocab(previous)
        throw error
      }
    },
    [commitVocab, markGuestTouched, writeVocabCloud],
  )

  const attachVocabStudent = useCallback(
    async (id: string, studentId: string): Promise<void> => {
      const existing = vocabBankRef.current.find((entry) => entry.id === id)
      if (!existing) return
      if ((existing.studentIds ?? []).includes(studentId)) return
      await updateVocabEntry(id, {
        studentIds: [...(existing.studentIds ?? []), studentId],
      })
    },
    [updateVocabEntry],
  )

  const detachVocabStudent = useCallback(
    async (id: string, studentId: string): Promise<void> => {
      const existing = vocabBankRef.current.find((entry) => entry.id === id)
      if (!existing) return
      if (!(existing.studentIds ?? []).includes(studentId)) return
      await updateVocabEntry(id, {
        studentIds: (existing.studentIds ?? []).filter((entry) => entry !== studentId),
      })
    },
    [updateVocabEntry],
  )

  const saveSessionVocabulary = useCallback(
    async (
      items: SessionVocabItem[],
      studentIds: string[],
      sessionId?: string,
    ): Promise<void> => {
      for (const item of items) {
        const term = item.term.replace(/\s+/g, ' ').trim()
        if (!term) continue
        await addVocabEntry({
          term,
          meaning: item.meaning.trim(),
          ...(item.example?.trim() ? { example: item.example.trim() } : {}),
          studentIds,
          ...(sessionId ? { sessionIds: [sessionId] } : {}),
        })
      }
    },
    [addVocabEntry],
  )

  const createCloudProfile = useCallback(
    async (input: ProfileInput): Promise<void> => {
      const uid = authUser?.uid
      if (!uid) throw new Error('Not signed in.')
      const fb = getFirebase()
      if (!fb) throw new Error('Firebase is not configured.')
      const displayName = input.displayName.replace(/\s+/g, ' ').trim().slice(0, 80)
      if (!displayName) throw new Error(MY_COPY.account.validation.displayName.en)
      const now = new Date().toISOString()
      const profile: CloudProfile = {
        displayName,
        email: authUser?.email ?? '',
        photoURL: sanitizePhotoUrl(input.photoURL),
        initials: sanitizeInitials(input.initials),
        defaultLanguage: normalizeDefaultLanguage(input.defaultLanguage),
        ...(normalizeTeacherHonorific(input.honorific)
          ? { honorific: normalizeTeacherHonorific(input.honorific) }
          : {}),
        ...(normalizeThemeId(input.theme) ? { theme: normalizeThemeId(input.theme) } : {}),
        ...(normalizeColorMode(input.colorMode)
          ? { colorMode: normalizeColorMode(input.colorMode) }
          : {}),
        ...(typeof input.myanmarNumerals === 'boolean'
          ? { myanmarNumerals: input.myanmarNumerals }
          : {}),
        ...(input.sayarCheck
          ? { sayarCheck: normalizeSayarCheckConfig(input.sayarCheck) }
          : {}),
        updatedAt: now,
      }
      const payload = { ...profileForFirestore(profile), createdAt: now }
      await setDoc(doc(fb.db, 'users', uid), payload, { merge: true })
      await updateCloudAuthProfile(profile.displayName, profile.photoURL ?? null).catch(
        (error) => console.warn('SayarLog: could not update Firebase Auth profile.', error),
      )
      setCloudProfile(profile)
      setAuthUser((previous) =>
        previous
          ? {
              ...previous,
              displayName: profile.displayName,
              photoURL: profile.photoURL ?? '',
            }
          : previous,
      )
      setNeedsProfile(false)
    },
    [authUser],
  )

  const updateCloudProfile = useCallback(
    async (patch: Partial<ProfileInput>): Promise<void> => {
      const uid = authUser?.uid
      if (!uid) throw new Error('Not signed in.')
      const fb = getFirebase()
      if (!fb) throw new Error('Firebase is not configured.')
      const base =
        cloudProfile ??
        normalizeProfile(undefined, {
          displayName: authUser?.displayName,
          email: authUser?.email,
          photoURL: authUser?.photoURL,
        })
      const displayName =
        'displayName' in patch
          ? (patch.displayName ?? '')
              .replace(/\s+/g, ' ')
              .trim()
              .slice(0, 80)
          : base.displayName
      if ('displayName' in patch && !displayName) {
        throw new Error(MY_COPY.account.validation.displayName.en)
      }
      const now = new Date().toISOString()
      const nextHonorific =
        'honorific' in patch ? normalizeTeacherHonorific(patch.honorific) : base.honorific
      const nextTheme = 'theme' in patch ? normalizeThemeId(patch.theme) : base.theme
      const nextColorMode =
        'colorMode' in patch ? normalizeColorMode(patch.colorMode) : base.colorMode
      const nextMyanmarNumerals =
        'myanmarNumerals' in patch
          ? normalizeBoolean(patch.myanmarNumerals)
          : base.myanmarNumerals
      const nextPhotoURL =
        'photoURL' in patch ? sanitizePhotoUrl(patch.photoURL) : base.photoURL
      const nextInitials =
        'initials' in patch ? sanitizeInitials(patch.initials) : base.initials
      const nextSayarCheck =
        'sayarCheck' in patch
          ? patch.sayarCheck
            ? normalizeSayarCheckConfig(patch.sayarCheck)
            : undefined
          : base.sayarCheck
      const profile: CloudProfile = {
        displayName,
        email: base.email || authUser?.email || '',
        ...(nextPhotoURL ? { photoURL: nextPhotoURL } : {}),
        ...(nextInitials ? { initials: nextInitials } : {}),
        defaultLanguage:
          'defaultLanguage' in patch
            ? normalizeDefaultLanguage(patch.defaultLanguage)
            : base.defaultLanguage,
        ...(nextHonorific ? { honorific: nextHonorific } : {}),
        ...(nextTheme ? { theme: nextTheme } : {}),
        ...(nextColorMode ? { colorMode: nextColorMode } : {}),
        ...(nextMyanmarNumerals !== undefined
          ? { myanmarNumerals: nextMyanmarNumerals }
          : {}),
        ...(nextSayarCheck ? { sayarCheck: nextSayarCheck } : {}),
        updatedAt: now,
      }
      // Only write fields explicitly included in the patch. Existing
      // SayarCheck-owned profile fields and SayarLog defaults never get
      // rewritten during routine preference syncs.
      const payload: Record<string, unknown> = { updatedAt: now }
      if ('displayName' in patch) payload.displayName = displayName
      if ('photoURL' in patch) {
        payload.photoURL = profile.photoURL ?? deleteField()
      }
      if ('initials' in patch) {
        payload.initials = profile.initials ?? deleteField()
      }
      if ('defaultLanguage' in patch) {
        payload.defaultLanguage = profile.defaultLanguage
      }
      if ('honorific' in patch) {
        payload.honorific = profile.honorific ?? deleteField()
      }
      if ('theme' in patch) {
        payload.theme = profile.theme ?? deleteField()
      }
      if ('colorMode' in patch) {
        payload.colorMode = profile.colorMode ?? deleteField()
      }
      if ('myanmarNumerals' in patch) {
        payload.myanmarNumerals =
          profile.myanmarNumerals ?? deleteField()
      }
      if ('sayarCheck' in patch) {
        if (
          nextSayarCheck &&
          !sameSayarCheckConfig(base.sayarCheck, nextSayarCheck)
        ) {
          // Write every known key explicitly. setDoc({ merge: true }) deep-
          // merges nested maps, so omitting an optional key (like
          // lastImportedAt or autoSync) would leave the old server value in
          // place and make the next snapshot look out of sync forever.
          payload.sayarCheck = {
            enabled: nextSayarCheck.enabled,
            autoSync: nextSayarCheck.autoSync ?? deleteField(),
            baseUrl: nextSayarCheck.baseUrl,
            syncKey: nextSayarCheck.syncKey,
            lastImportedAt: nextSayarCheck.lastImportedAt ?? deleteField(),
          }
        } else if (!nextSayarCheck && base.sayarCheck) {
          payload.sayarCheck = deleteField()
        }
      }
      await setDoc(doc(fb.db, 'users', uid), payload, { merge: true })
      if ('displayName' in patch || 'photoURL' in patch) {
        await updateCloudAuthProfile(profile.displayName, profile.photoURL ?? null).catch(
          (error) => console.warn('SayarLog: could not update Firebase Auth profile.', error),
        )
      }
      if ('displayName' in patch || 'photoURL' in patch) {
        setAuthUser((previous) =>
          previous
            ? {
                ...previous,
                displayName: profile.displayName,
                photoURL: profile.photoURL ?? '',
              }
            : previous,
        )
      }
      setCloudProfile((previous) =>
        previous && sameCloudProfile(previous, profile) ? previous : profile,
      )
    },
    [authUser, cloudProfile],
  )

  const resolveConflict = useCallback(async (choice: ConflictChoice): Promise<void> => {
    const context = conflictContextRef.current
    if (!context) return
    setConflictBusy(true)
    try {
      await context.resolve(choice)
    } finally {
      setConflictBusy(false)
    }
  }, [])

  const addSession = useCallback(async (input: NewSessionInput, requestedId?: string): Promise<SessionLog> => {
    markGuestTouched()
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

    const explicitId = typeof requestedId === 'string' ? requestedId.trim() : ''
    const sessionId =
      explicitId && !sessionsRef.current.some((item) => item.id === explicitId)
        ? explicitId
        : newId()
    const session: SessionLog = { ...base, id: sessionId }
    // Optimistic update so charts and history react immediately; Firestore's
    // local cache streams the write and the snapshot confirms it.
    setSessions((previous) =>
      sortSessionsDesc([session, ...previous.filter((item) => item.id !== session.id)]),
    )

    if (backendRef.current === 'cloud') {
      const fb = getFirebase()
      if (!fb) {
        setSessions((previous) => previous.filter((item) => item.id !== session.id))
        throw new Error('Firebase is not configured.')
      }
      try {
        await setDoc(
          doc(fb.db, 'sessions', session.id),
          withOwnerId(fb, base as Record<string, unknown>),
          { merge: true },
        )
      } catch (error) {
        setSessions((previous) => previous.filter((item) => item.id !== session.id))
        throw error
      }
    }

    return session
  }, [markGuestTouched])

  const deleteSession = useCallback(async (id: string): Promise<SessionLog | null> => {
    markGuestTouched()
    const removed = sessionsRef.current.find((session) => session.id === id) ?? null
    if (!removed) return null

    setSessions((previous) => previous.filter((session) => session.id !== id))

    if (backendRef.current === 'cloud') {
      const fb = getFirebase()
      if (!fb) {
        setSessions((previous) =>
          sortSessionsDesc([removed, ...previous.filter((item) => item.id !== removed.id)]),
        )
        throw new Error('Firebase is not configured.')
      }
      try {
        await deleteDoc(doc(fb.db, 'sessions', id))
      } catch (error) {
        setSessions((previous) =>
          sortSessionsDesc([removed, ...previous.filter((item) => item.id !== removed.id)]),
        )
        throw error
      }
    }
    return removed
  }, [markGuestTouched])

  const restoreSession = useCallback(async (session: SessionLog): Promise<void> => {
    markGuestTouched()
    const restored: SessionLog = {
      ...session,
      updatedAt: nextIsoTimestamp(session.updatedAt ?? session.createdAt),
    }
    setSessions((previous) =>
      sortSessionsDesc([restored, ...previous.filter((item) => item.id !== restored.id)]),
    )
    if (backendRef.current === 'cloud') {
      const fb = getFirebase()
      if (!fb) {
        setSessions((previous) => previous.filter((item) => item.id !== restored.id))
        throw new Error('Firebase is not configured.')
      }
      const { id, ...data } = restored
      try {
        await setDoc(
          doc(fb.db, 'sessions', id),
          withOwnerId(fb, compact(data) as Record<string, unknown>),
          { merge: true },
        )
      } catch (error) {
        setSessions((previous) => previous.filter((item) => item.id !== restored.id))
        throw error
      }
    }
  }, [markGuestTouched])

  const updateSession = useCallback(
    async (id: string, patch: Partial<Omit<SessionLog, 'id'>>): Promise<void> => {
      markGuestTouched()
      const now = new Date().toISOString()
      const existing = sessionsRef.current.find((session) => session.id === id) ?? null
      if (!existing) throw new Error('Session no longer exists.')

      let fb: FirebaseServices | null = null
      if (backendRef.current === 'cloud') {
        fb = getFirebase()
        if (!fb) throw new Error('Firebase is not configured.')
      }

      const optionalKeys = [
        'task',
        'lessonTopic',
        'nextLessonTopic',
        'notes',
        'homeworkNote',
        'linkedHomeworkId',
        'isExam',
        'examTitle',
        'nextClassCue',
        'selectedSubskills',
        'flaggedDiagnosticIds',
        'flaggedErrors',
        'confidencePulse',
        'pinnedChecks',
        'emotion',
        'previousHomeworkFeedback',
        'vocabulary',
        'reflection',
        'topicBlocks',
        'skillNotes',
      ] as const
      const clearKeys = optionalKeys.filter((key) => {
        if (!(key in patch)) return false
        const value = patch[key]
        if (value === undefined || value === null || value === '') return true
        if (Array.isArray(value) && value.length === 0) return true
        if (typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0) {
          return true
        }
        return false
      })
      const localPatch: Record<string, unknown> = { ...patch, updatedAt: now }
      clearKeys.forEach((key) => {
        localPatch[key] = undefined
      })
      setSessions((previous) => applyLocalPatch(previous, id, localPatch))

      if (fb) {
        const cloudUpdates: Record<string, unknown> = { ...patch, updatedAt: now }
        clearKeys.forEach((key) => {
          cloudUpdates[key] = deleteField()
        })
        optionalKeys.forEach((key) => {
          if (!(key in cloudUpdates) || cloudUpdates[key] !== undefined) return
          if (!clearKeys.includes(key)) cloudUpdates[key] = deleteField()
        })
        try {
          await setDoc(
            doc(fb.db, 'sessions', id),
            withOwnerId(fb, compact(cloudUpdates) as Record<string, unknown>),
            { merge: true },
          )
        } catch (error) {
          setSessions((previous) =>
            previous.map((session) => (session.id === id ? existing : session)),
          )
          throw error
        }
      }
    },
    [markGuestTouched],
  )

  const addStudent = useCallback(async (input: NewStudentInput): Promise<Student> => {
    markGuestTouched()
    const now = new Date().toISOString()
    const usedCodes = studentsRef.current.map((student) => student.studentCode)
    const usedUpper = new Set(
      usedCodes
        .map((code) => normalizeStudentCode(code)?.toUpperCase())
        .filter((code): code is string => Boolean(code)),
    )
    const requestedCode = normalizeStudentCode(input.studentCode)
    const studentCode =
      requestedCode && !usedUpper.has(requestedCode.toUpperCase())
        ? requestedCode
        : generateStudentCode(usedCodes)
    const base = compact({
      ...input,
      studentCode,
      name: input.name.trim(),
      schoolId: input.schoolId || '',
      source: input.source || DEFAULT_SCHOOL_TAG,
      createdAt: now,
      updatedAt: now,
    })

    const student: Student = { ...base, id: newId() }
    setStudents((previous) => [...previous.filter((item) => item.id !== student.id), student])

    if (backendRef.current === 'cloud') {
      const fb = getFirebase()
      if (!fb) {
        setStudents((previous) => previous.filter((item) => item.id !== student.id))
        throw new Error('Firebase is not configured.')
      }
      try {
        await setDoc(
          doc(fb.db, 'students', student.id),
          withOwnerId(fb, base as Record<string, unknown>),
          { merge: true },
        )
      } catch (error) {
        setStudents((previous) => previous.filter((item) => item.id !== student.id))
        throw error
      }
    }

    return student
  }, [markGuestTouched])

  const applyStudentLocalPatch = useCallback((id: string, patch: Record<string, unknown>) => {
    setStudents((previous) => applyLocalPatch(previous, id, patch))
  }, [])

  const updateStudent = useCallback(
    async (id: string, patch: Partial<Omit<Student, 'id'>>): Promise<void> => {
      markGuestTouched()
      const now = new Date().toISOString()
      const existing = studentsRef.current.find((student) => student.id === id) ?? null
      if (!existing) throw new Error('Student no longer exists.')

      let fb: FirebaseServices | null = null
      if (backendRef.current === 'cloud') {
        fb = getFirebase()
        if (!fb) throw new Error('Firebase is not configured.')
      }

      const ownerId = fb?.auth.currentUser?.uid
      const write = buildStudentWrite(existing, patch, now, ownerId)
      // Optimistic local patch first; the cloud write resolves from the local
      // cache and never waits for a server transaction round-trip.
      applyStudentLocalPatch(id, write.localPatch)

      if (fb) {
        const updates = { ...write.cloudPayload, ...write.tombstoneUpdates }
        if (Object.keys(updates).length > 0) {
          try {
            await updateDoc(doc(fb.db, 'students', id), updates)
          } catch (error) {
            setStudents((previous) =>
              previous.map((student) => (student.id === id ? existing : student)),
            )
            throw error
          }
        }
      }
    },
    [applyStudentLocalPatch, markGuestTouched],
  )

  /* -------------------------------- schools ------------------------------- */

  const addSchool = useCallback(
    async (input: Omit<School, 'id' | 'createdAt'>): Promise<School> => {
      markGuestTouched()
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

      const school: School = { ...base, id: newId() }
      setSchools((previous) => [...previous.filter((item) => item.id !== school.id), school])

      if (backendRef.current === 'cloud') {
        const fb = getFirebase()
        if (!fb) {
          setSchools((previous) => previous.filter((item) => item.id !== school.id))
          throw new Error('Firebase is not configured.')
        }
        try {
          await setDoc(
            doc(fb.db, SCHOOLS_COLLECTION, school.id),
            withOwnerId(fb, base as Record<string, unknown>),
            { merge: true },
          )
        } catch (error) {
          setSchools((previous) => previous.filter((item) => item.id !== school.id))
          throw error
        }
      }

      return school
    },
    [markGuestTouched],
  )

  const updateSchool = useCallback(
    async (id: string, patch: Partial<Omit<School, 'id'>>): Promise<void> => {
      markGuestTouched()
      const now = new Date().toISOString()
      const clean = compact(patch)
      const removable = [
        'timezone',
        'focusSkills',
        'subskillPresets',
        'examInterval',
      ] as const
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
      const previousSchool = schoolsRef.current.find((school) => school.id === id) ?? null
      if (backendRef.current === 'cloud') {
        const fb = getFirebase()
        if (!fb) throw new Error('Firebase is not configured.')
        const uid = fb.auth.currentUser?.uid
        if (uid) payload.ownerId = uid
        setSchools((previous) => applyLocalPatch(previous, id, localPatch))
        try {
          await updateDoc(doc(fb.db, SCHOOLS_COLLECTION, id), payload)
        } catch (error) {
          setSchools((previous) =>
            previous.map((school) => (school.id === id && previousSchool ? previousSchool : school)),
          )
          throw error
        }
        return
      }
      setSchools((previous) => applyLocalPatch(previous, id, localPatch))
    },
    [markGuestTouched],
  )

  const deleteSchool = useCallback(async (id: string): Promise<void> => {
    markGuestTouched()
    const affected = studentsRef.current.filter((student) => student.schoolId === id)
    const previousSchools = schoolsRef.current
    const previousStudents = studentsRef.current
    const now = new Date().toISOString()

    // Optimistic removal / unassignment first.
    setSchools((previous) => previous.filter((school) => school.id !== id))
    setStudents((previous) =>
      previous.map((student) =>
        student.schoolId === id ? { ...student, schoolId: '', updatedAt: now } : student,
      ),
    )

    if (backendRef.current === 'cloud') {
      const fb = getFirebase()
      if (!fb) {
        setSchools(previousSchools)
        setStudents(previousStudents)
        throw new Error('Firebase is not configured.')
      }
      const uid = fb.auth.currentUser?.uid
      const batch = writeBatch(fb.db)
      affected.forEach((student) => {
        const update: Record<string, unknown> = {
          schoolId: '',
          groupId: '',
          updatedAt: now,
        }
        if (uid) update.ownerId = uid
        batch.update(doc(fb.db, 'students', student.id), update)
      })
      batch.delete(doc(fb.db, SCHOOLS_COLLECTION, id))
      try {
        await batch.commit()
      } catch (error) {
        setSchools(previousSchools)
        setStudents(previousStudents)
        throw error
      }
    }
  }, [markGuestTouched])

  /* ------------------------- migration / sample data ---------------------- */

  const runMigration = useCallback((): MigrationResult => {
    const at = new Date().toISOString()
    if (backendRef.current === 'local') {
      guestEngagedRef.current = true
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
          const students = backfillStudentCodes(normalized.students).students
          setSchools(normalized.schools)
          setStudents(students)
          setSessions(normalized.sessions)
          return {
            schools: normalized.schools.length,
            students: students.length,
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
    markGuestTouched()
    const seed: LocalData = createSeedLocalData()
    if (backendRef.current === 'cloud') {
      const fb = getFirebase()
      if (!fb) throw new Error('Firebase is not configured.')
      const prepared = prepareForCloudUpload(seed, EMPTY_CLOUD_IDS)
      const batch = writeBatch(fb.db)
      const at = new Date().toISOString()
      prepared.schools.forEach(({ id, ...data }) =>
        batch.set(
          doc(fb.db, SCHOOLS_COLLECTION, id),
          withOwnerId(fb, compact({ ...data, updatedAt: at })),
        ),
      )
      prepared.students.forEach(({ id, ...data }) =>
        batch.set(
          doc(fb.db, 'students', id),
          withOwnerId(fb, compact({ ...data, updatedAt: at })),
        ),
      )
      prepared.sessions.forEach(({ id, ...data }) =>
        batch.set(
          doc(fb.db, 'sessions', id),
          withOwnerId(fb, compact({ ...data, updatedAt: at })),
        ),
      )
      await batch.commit()
      setSchools(prepared.schools)
      setStudents(prepared.students)
      setSessions(prepared.sessions)
      commitVocab(prepared.vocabBank)
      return
    }
    setSchools(seed.schools)
    setStudents(seed.students)
    setSessions(seed.sessions)
    commitVocab(seed.vocabBank)
  }, [commitVocab, markGuestTouched])

  /** Delete every document in a Firestore collection in safe 400-op batches. */
  const clearCloudCollection = useCallback(
    async (fb: NonNullable<ReturnType<typeof getFirebase>>, name: string, uid: string) => {
      for (let pass = 0; pass < 40; pass += 1) {
        const snapshot = await getDocs(
          query(collection(fb.db, name), where('ownerId', '==', uid)),
        )
        if (snapshot.empty) return
        const batch = writeBatch(fb.db)
        snapshot.docs.slice(0, 400).forEach((entry) => batch.delete(entry.ref))
        await batch.commit()
        if (snapshot.size <= 400) return
      }
    },
    [],
  )

  const resetAllData = useCallback(async (): Promise<ResetAllDataResult> => {
    const failedCollections: string[] = []
    if (backendRef.current === 'cloud') {
      const fb = getFirebase()
      if (!fb) {
        failedCollections.push('schools', 'students', 'sessions')
      } else {
        const uid = fb.auth.currentUser?.uid
        if (!uid) {
          failedCollections.push('schools', 'students', 'sessions')
        } else {
          for (const name of [SCHOOLS_COLLECTION, 'students', 'sessions']) {
            try {
              await clearCloudCollection(fb, name, uid)
            } catch (error) {
              console.warn(`SayarLog: could not clear Firestore collection "${name}".`, error)
              failedCollections.push(name)
            }
          }
          for (const nestedName of ['customDiagnostics', 'vocabBank']) {
            try {
              const nested = await getDocs(collection(fb.db, 'users', uid, nestedName))
              for (let index = 0; index < nested.docs.length; index += 400) {
                const batch = writeBatch(fb.db)
                nested.docs.slice(index, index + 400).forEach((entry) => batch.delete(entry.ref))
                await batch.commit()
              }
            } catch (error) {
              console.warn(`SayarLog: could not clear ${nestedName}.`, error)
              failedCollections.push(nestedName)
            }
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
    guestEngagedRef.current = backendRef.current === 'local'
    setSchools([])
    setStudents([])
    setSessions([])
    setCustomDiagnostics([])
    commitVocab([])

    return { cloudSynced: failedCollections.length === 0, failedCollections }
  }, [clearCloudCollection, commitVocab])

  const deleteAccount = useCallback(async (): Promise<void> => {
    const uid = authUser?.uid
    if (!uid) throw new Error('Sign in to delete your account.')
    const fb = getFirebase()
    if (!fb) throw new Error('Firebase is not configured.')
    for (const name of [SCHOOLS_COLLECTION, 'students', 'sessions']) {
      await clearCloudCollection(fb, name, uid)
    }
    for (const nestedName of ['customDiagnostics', 'vocabBank']) {
      const nested = await getDocs(collection(fb.db, 'users', uid, nestedName))
      for (let index = 0; index < nested.docs.length; index += 400) {
        const batch = writeBatch(fb.db)
        nested.docs.slice(index, index + 400).forEach((entry) => batch.delete(entry.ref))
        await batch.commit()
      }
    }
    await deleteDoc(doc(fb.db, 'users', uid))
    await deleteCloudAccount()
    try {
      window.localStorage.removeItem(STORAGE_KEY)
      window.localStorage.removeItem(LEGACY_CALENDAR_KEY)
      window.localStorage.removeItem('sayarlog:prefs:v1')
      window.localStorage.removeItem('sayarlog:theme')
      window.localStorage.removeItem('sayarlog:theme:v2')
      window.localStorage.removeItem('sayarlog:color-mode:v1')
      window.localStorage.removeItem('sayarlog:cue-bank:v1')
      window.localStorage.removeItem('sayarlog:session-draft:v1')
    } catch (error) {
      console.warn('SayarLog: could not clear local cache after deleting the account.', error)
    }
    guestEngagedRef.current = false
    setSchools([])
    setStudents([])
    setSessions([])
    setCustomDiagnostics([])
    commitVocab([])
  }, [authUser, clearCloudCollection, commitVocab])

  const dismissNotice = useCallback(() => setNotice(null), [])

  const syncNow = useCallback(async (): Promise<SyncNowResult> => {
    if (!authUser) {
      const message = 'You are using Guest mode on this device.'
      const hint = 'Log in or sign up from Account to sync your notebook across devices.'
      setSyncState('signed-out')
      setSyncIssue(null)
      setNotice(`${message} ${hint}`)
      return { ok: false, status: 'signed-out', message, hint }
    }
    if (needsProfile) {
      const message = 'Finish creating your profile to turn on cloud sync.'
      const hint = 'Open Account and save your profile first.'
      setNotice(`${message} ${hint}`)
      return { ok: false, status: 'syncing', message, hint }
    }
    if (!cloudConfigured) {
      const issue = missingFirebaseConfigDiagnostic()
      setSyncState('error')
      setSyncIssue(issue)
      return { ok: false, status: 'error', message: issue.message, hint: issue.hint }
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
      const uid = fb.auth.currentUser?.uid ?? authUser.uid
      // A single tiny server round-trip checks auth, rules and connectivity
      // without re-downloading the whole notebook; listeners stream the rest.
      await getDocFromServer(doc(fb.db, 'users', uid))
      setSyncState('synced')
      setSyncIssue(null)
      setNotice(null)
      setLastSyncedAt(new Date().toISOString())
      if (backendRef.current !== 'cloud') setCloudRetryToken((token) => token + 1)
      return {
        ok: true,
        status: 'synced',
        message: 'Firestore live sync check succeeded. Everything is up to date.',
      }
    } catch (error) {
      const issue = diagnoseFirebaseError(error)
      console.error(
        `SayarLog: manual sync check failed [${issue.code}]: ${issue.message}${issue.hint ? ` — ${issue.hint}` : ''}`,
        error,
      )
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
  }, [authUser, needsProfile, cloudConfigured])

  const exportBackup = useCallback((): ExportBackupResult => {
    const payload = {
      app: 'SayarLog',
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      schools: schoolsRef.current,
      students: studentsRef.current,
      sessions: sessionsRef.current,
      customDiagnostics: customDiagnosticsRef.current.filter((entry) => !entry.deleted),
      vocabBank: dedupeVocabEntries(vocabBankRef.current),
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
      customDiagnostics: customDiagnostics.filter((entry) => !entry.deleted),
      addCustomDiagnostic,
      updateCustomDiagnostic,
      deleteCustomDiagnostic,
      vocabBank: dedupeVocabEntries(vocabBank),
      addVocabEntry,
      updateVocabEntry,
      deleteVocabEntry,
      attachVocabStudent,
      detachVocabStudent,
      saveSessionVocabulary,
      deleteAccount,
      status,
      backend,
      cloudConfigured,
      authReady,
      profileLoading,
      needsProfile,
      authUser,
      cloudProfile,
      syncStatus: syncState,
      syncIssue,
      lastSyncedAt,
      online,
      conflict,
      conflictBusy,
      resolveConflict,
      createCloudProfile,
      updateCloudProfile,
      signUpEmail,
      signInEmail,
      signInGoogle,
      signOutUser,
      syncNow,
      exportBackup,
      notice,
      dismissNotice,
      addStudent,
      updateStudent,
      addSession,
      deleteSession,
      restoreSession,
      updateSession,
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
      customDiagnostics,
      addCustomDiagnostic,
      updateCustomDiagnostic,
      deleteCustomDiagnostic,
      vocabBank,
      addVocabEntry,
      updateVocabEntry,
      deleteVocabEntry,
      attachVocabStudent,
      detachVocabStudent,
      saveSessionVocabulary,
      deleteAccount,
      status,
      backend,
      cloudConfigured,
      authReady,
      profileLoading,
      needsProfile,
      authUser,
      cloudProfile,
      syncState,
      syncIssue,
      lastSyncedAt,
      online,
      conflict,
      conflictBusy,
      resolveConflict,
      createCloudProfile,
      updateCloudProfile,
      signUpEmail,
      signInEmail,
      signInGoogle,
      signOutUser,
      syncNow,
      exportBackup,
      notice,
      dismissNotice,
      addStudent,
      updateStudent,
      addSession,
      deleteSession,
      restoreSession,
      updateSession,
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
