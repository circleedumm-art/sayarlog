import type {
  CEFRLevel,
  ExamRecord,
  SayarCheckConfig,
  SayarCheckPayload,
  SayarCheckSkillStat,
  SayarCheckStatus,
  SayarCheckSubmission,
  SayarCheckTest,
  Student,
} from '../types'

export const DEFAULT_SAYARCHECK_BASE_URL = 'https://sayar-check.vercel.app'
export const SAYARCHECK_SYNC_KEY_PREFIX = 'sck_live_'
const SAYARCHECK_SYNC_KEY_MIN_LENGTH = 24

/* ------------------------------ validation ------------------------------- */

/**
 * SayarCheck sync keys are generated as `sck_live_` followed by a random
 * alphanumeric token. Require the prefix plus a reasonable minimum length so
 * accidental paste fragments are rejected before connecting.
 */
export function isValidSyncKey(key: string): boolean {
  if (typeof key !== 'string') return false
  const trimmed = key.trim()
  if (!trimmed.startsWith(SAYARCHECK_SYNC_KEY_PREFIX)) return false
  if (trimmed.length < SAYARCHECK_SYNC_KEY_MIN_LENGTH) return false
  return /^[A-Za-z0-9_-]+$/.test(trimmed.slice(SAYARCHECK_SYNC_KEY_PREFIX.length))
}

/** Normalizes the portal base URL, defaulting to the hosted SayarCheck app. */
export function normalizeSayarCheckBaseUrl(raw: string): string {
  const trimmed = typeof raw === 'string' ? raw.trim() : ''
  if (!trimmed || trimmed.startsWith('//')) return DEFAULT_SAYARCHECK_BASE_URL
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const url = new URL(candidate)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
      return DEFAULT_SAYARCHECK_BASE_URL
    }
    const path = url.pathname.replace(/\/+$/, '')
    return `${url.origin}${path}`
  } catch {
    return DEFAULT_SAYARCHECK_BASE_URL
  }
}

export function normalizeSayarCheckConfig(value: unknown): SayarCheckConfig {
  const raw =
    value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  const baseUrl =
    typeof raw.baseUrl === 'string'
      ? normalizeSayarCheckBaseUrl(raw.baseUrl)
      : DEFAULT_SAYARCHECK_BASE_URL
  const syncKey =
    typeof raw.syncKey === 'string' ? raw.syncKey.trim().slice(0, 160) : ''
  const lastImportedAt =
    typeof raw.lastImportedAt === 'string' && raw.lastImportedAt.trim()
      ? raw.lastImportedAt.trim()
      : undefined
  const hasExplicitAutoSync = typeof raw.autoSync === 'boolean'
  const autoSync = hasExplicitAutoSync ? (raw.autoSync as boolean) : undefined
  const enabled = autoSync ?? raw.enabled === true
  return {
    enabled,
    ...(autoSync !== undefined ? { autoSync } : {}),
    baseUrl,
    syncKey,
    ...(lastImportedAt ? { lastImportedAt } : {}),
  }
}

/**
 * SayarCheck is available without a sync key now that the shared Firebase
 * account provides automatic access. Signed-in accounts default to auto-sync
 * on unless the teacher explicitly paused it (`autoSync: false`). Older
 * configs fall back to their legacy `enabled` flag until the live provider
 * turns auto-sync on for the signed-in account.
 */
export function isSayarCheckEnabled(
  config: Pick<SayarCheckConfig, 'enabled' | 'syncKey'> & { autoSync?: boolean },
): boolean {
  return Boolean(config.autoSync ?? config.enabled)
}

/* --------------------------- share code & links -------------------------- */

/** Accepts `EXM509`, `EXM509` with whitespace, or a full `/t/EXM509` URL. */
export function extractShareCode(shareCodeOrUrl: string): string {
  if (typeof shareCodeOrUrl !== 'string') return ''
  const raw = shareCodeOrUrl.trim().replace(/^["']|["']$/g, '').trim()
  if (!raw) return ''

  const fromPath = (pathname: string): string => {
    const segments = pathname.split('/').filter(Boolean)
    const tIndex = segments.findIndex((segment) => segment.toLowerCase() === 't')
    if (tIndex >= 0 && segments[tIndex + 1]) {
      return decodeURIComponent(segments[tIndex + 1]).trim().toUpperCase()
    }
    return ''
  }

  if (/^https?:\/\//i.test(raw)) {
    try {
      const url = new URL(raw)
      const fromT = fromPath(url.pathname)
      if (fromT) return fromT
      const segments = url.pathname.split('/').filter(Boolean)
      if (segments.length > 0) {
        return decodeURIComponent(segments[segments.length - 1]).trim().toUpperCase()
      }
    } catch {
      // Fall through to plain string parsing below.
    }
  }

  const withoutQuery = raw.split(/[?#]/)[0].replace(/\/+$/, '')
  const fromT = fromPath(withoutQuery)
  if (fromT) return fromT
  if (withoutQuery.includes('/')) {
    const last = withoutQuery.split('/').filter(Boolean).pop() ?? ''
    return last.trim().toUpperCase()
  }
  return withoutQuery.trim().toUpperCase()
}

/**
 * Builds the personalized exam link a learner opens:
 * `${baseUrl}/t/${shareCode}?studentRef=${studentId}`
 */
export function buildStudentExamLink(
  baseUrl: string,
  shareCodeOrUrl: string,
  studentId: string,
): string {
  const base = normalizeSayarCheckBaseUrl(baseUrl)
  const shareCode = extractShareCode(shareCodeOrUrl)
  const ref = typeof studentId === 'string' ? studentId.trim() : ''
  if (!shareCode || !ref) return ''
  return `${base}/t/${encodeURIComponent(shareCode)}?studentRef=${encodeURIComponent(ref)}`
}

/* --------------------------- payload normalization ----------------------- */

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function asString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed ? trimmed : undefined
}

function asNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return undefined
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function normalizeSkillBreakdown(value: unknown): Record<string, SayarCheckSkillStat> {
  const result: Record<string, SayarCheckSkillStat> = {}
  if (Array.isArray(value)) {
    value.forEach((entry) => {
      const record = asRecord(entry)
      if (!record) return
      const key =
        asString(record.skill) ??
        asString(record.name) ??
        asString(record.id) ??
        asString(record.label)
      const earned = asNumber(record.earned ?? record.score ?? record.points)
      const total = asNumber(
        record.total ?? record.max ?? record.maxScore ?? record.totalPossibleScore,
      )
      if (!key || earned === undefined || total === undefined) return
      result[key.trim().toLowerCase()] = {
        earned: Math.max(0, earned),
        total: Math.max(0, total),
      }
    })
    return result
  }
  const record = asRecord(value)
  if (!record) return result
  Object.entries(record).forEach(([key, raw]) => {
    const entry = asRecord(raw)
    if (!entry) return
    const earned = asNumber(entry.earned ?? entry.score ?? entry.points)
    const total = asNumber(
      entry.total ?? entry.max ?? entry.maxScore ?? entry.totalPossibleScore,
    )
    if (earned === undefined || total === undefined) return
    const cleanKey = key.trim().toLowerCase()
    if (!cleanKey) return
    result[cleanKey] = {
      earned: Math.max(0, earned),
      total: Math.max(0, total),
    }
  })
  return result
}

function normalizeSubmission(
  raw: unknown,
  parentMeta: Record<string, unknown>,
): SayarCheckSubmission | null {
  const record = asRecord(raw)
  if (!record) return null

  const shareCodeRaw =
    asString(record.shareCode) ?? asString(parentMeta.shareCode) ?? ''
  const shareUrlRaw =
    asString(record.shareUrl) ?? asString(parentMeta.shareUrl) ?? ''
  const shareCode = extractShareCode(shareCodeRaw || shareUrlRaw)
  const shareUrl =
    shareUrlRaw ||
    (shareCode ? `${DEFAULT_SAYARCHECK_BASE_URL}/t/${shareCode}` : '')

  const examId =
    asString(record.examId) ??
    asString(record.testId) ??
    asString(parentMeta.examId) ??
    asString(parentMeta.testId) ??
    shareCode ??
    'sayarcheck'

  const title =
    asString(record.title) ??
    asString(record.examTitle) ??
    asString(parentMeta.title) ??
    asString(parentMeta.examTitle) ??
    'SayarCheck exam'
  const mode =
    asString(record.mode) ??
    asString(record.examMode) ??
    asString(parentMeta.mode) ??
    asString(parentMeta.examMode) ??
    'exam'

  const studentName =
    asString(record.studentName) ?? asString(record.name) ?? ''
  const studentRefRaw =
    asString(record.studentRef) ?? asString(record.studentId) ?? ''
  const studentRef = studentRefRaw || null

  if (!studentName && !studentRef) return null

  const scoreRaw = asNumber(record.score)
  const autoScore = asNumber(record.autoScore) ?? 0
  const manualScore = asNumber(record.manualScore) ?? 0
  const score =
    scoreRaw !== undefined
      ? scoreRaw
      : Math.round((autoScore + manualScore) * 100) / 100
  if (!Number.isFinite(score) || score < 0) return null

  const totalPossibleScore =
    asNumber(record.totalPossibleScore) ??
    asNumber(record.maxScore) ??
    asNumber(parentMeta.totalPossibleScore) ??
    0
  const percentageRaw =
    asNumber(record.percentage) ??
    asNumber(record.percent) ??
    (totalPossibleScore > 0 ? (score / totalPossibleScore) * 100 : undefined)
  if (percentageRaw === undefined || !Number.isFinite(percentageRaw)) return null
  const percentage = clamp(Math.round(percentageRaw), 0, 100)

  const statusRaw = asString(record.status)?.toLowerCase()
  const status: SayarCheckStatus =
    statusRaw === 'pending_review' ? 'pending_review' : 'graded'

  const submittedAt =
    asString(record.submittedAt) ??
    asString(record.submitted_at) ??
    asString(parentMeta.submittedAt) ??
    ''

  return {
    examId,
    shareCode,
    shareUrl,
    title,
    mode,
    studentRef,
    studentName,
    score,
    totalPossibleScore: Math.max(0, totalPossibleScore),
    percentage,
    skillBreakdown: normalizeSkillBreakdown(
      record.skillBreakdown ?? parentMeta.skillBreakdown,
    ),
    status,
    submittedAt,
  }
}

/**
 * Parses a SayarCheck JSON export (full `{ examId, shareCode, ..., results: [] }`
 * payload or a single submission record) into a normalized payload. Returns
 * `null` for invalid JSON or payloads without usable submission data.
 */
export function parseSayarCheckPayload(rawJson: string): SayarCheckPayload | null {
  if (typeof rawJson !== 'string') return null
  const trimmed = rawJson.trim()
  if (!trimmed) return null

  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed)
  } catch {
    return null
  }

  let root: Record<string, unknown>
  let resultsRaw: unknown[] | null = null
  if (Array.isArray(parsed)) {
    root = {}
    resultsRaw = parsed
  } else {
    const record = asRecord(parsed)
    if (!record) return null
    root = record
    const wrapped = asRecord(root.data)
    const base = wrapped && !asString(root.examId) && !asString(root.shareCode) ? wrapped : root
    const resultsCandidate =
      base.results ?? base.submissions ?? base.records ?? root.results ?? root.submissions
    if (Array.isArray(resultsCandidate)) resultsRaw = resultsCandidate
    root = base
  }

  const examMeta = asRecord(root.exam) ?? asRecord(root.test) ?? root
  const parentMeta: Record<string, unknown> = { ...root, ...(examMeta ?? {}) }

  const list = resultsRaw ?? [root]
  const submissions = list
    .map((entry) => normalizeSubmission(entry, parentMeta))
    .filter((entry): entry is SayarCheckSubmission => entry !== null)

  const first = submissions[0]
  const shareCode = extractShareCode(
    asString(parentMeta.shareCode) ??
      asString(parentMeta.shareUrl) ??
      first?.shareCode ??
      first?.shareUrl ??
      '',
  )
  const shareUrl =
    asString(parentMeta.shareUrl) ??
    first?.shareUrl ??
    (shareCode ? `${DEFAULT_SAYARCHECK_BASE_URL}/t/${shareCode}` : '')
  const examId =
    asString(parentMeta.examId) ??
    asString(parentMeta.testId) ??
    first?.examId ??
    shareCode ??
    ''
  const title =
    asString(parentMeta.title) ??
    asString(parentMeta.examTitle) ??
    first?.title ??
    'SayarCheck exam'
  const mode =
    asString(parentMeta.mode) ??
    asString(parentMeta.examMode) ??
    first?.mode ??
    'exam'

  if (submissions.length === 0) {
    const hadResultsArray = resultsRaw !== null
    const hasMetadata = Boolean(
      asString(root.examId) ??
        asString(root.testId) ??
        asString(root.shareCode) ??
        asString(root.shareUrl) ??
        asString(root.title),
    )
    if (!hadResultsArray || !hasMetadata) return null
  }

  return {
    examId,
    shareCode,
    shareUrl,
    title,
    mode,
    submissions,
  }
}

/* ----------------------- Firestore live normalization -------------------- */

/** Normalizes one Firestore `tests` document from SayarCheck. */
export function normalizeSayarCheckTest(
  value: unknown,
  baseUrl: string = DEFAULT_SAYARCHECK_BASE_URL,
): SayarCheckTest | null {
  const record = asRecord(value)
  if (!record) return null

  const shareCode = extractShareCode(
    asString(record.shareCode) ?? asString(record.shareUrl) ?? '',
  )
  const id =
    asString(record.id) ?? asString(record.testId) ?? shareCode
  if (!id) return null

  const base = normalizeSayarCheckBaseUrl(baseUrl)
  const shareUrl =
    asString(record.shareUrl) ??
    (shareCode ? `${base}/t/${shareCode}` : '')
  const title =
    asString(record.title) ??
    asString(record.examTitle) ??
    'SayarCheck exam'
  const mode =
    asString(record.mode) ?? asString(record.examMode) ?? 'exam'
  const status = asString(record.status)?.toLowerCase() ?? 'published'
  const description = asString(record.description)
  const createdAt = asString(record.createdAt)
  const updatedAt = asString(record.updatedAt)

  return {
    id,
    title,
    mode,
    status,
    shareCode,
    shareUrl,
    ...(description ? { description } : {}),
    ...(createdAt ? { createdAt } : {}),
    ...(updatedAt ? { updatedAt } : {}),
  }
}

/**
 * Normalizes one Firestore `submissions` document, optionally borrowing
 * title/share-code/mode metadata from its parent SayarCheck test.
 */
export function normalizeSayarCheckSubmission(
  value: unknown,
  test?: SayarCheckTest | null,
): SayarCheckSubmission | null {
  const parentMeta: Record<string, unknown> = test
    ? {
        examId: test.id,
        shareCode: test.shareCode,
        shareUrl: test.shareUrl,
        title: test.title,
        mode: test.mode,
      }
    : {}
  return normalizeSubmission(value, parentMeta)
}

/* --------------------------- student matching ---------------------------- */

export type SayarCheckStudent = Pick<Student, 'id' | 'name'> & {
  studentCode?: string
  nameMy?: string
}

export interface SayarCheckMatchedSubmission<
  T extends SayarCheckStudent = SayarCheckStudent,
> {
  submission: SayarCheckSubmission
  student: T
  matchedBy: 'studentRef' | 'studentName'
}

export interface SayarCheckUnmatchedSubmission {
  submission: SayarCheckSubmission
  warning: string
}

export interface SayarCheckMatchResult<
  T extends SayarCheckStudent = SayarCheckStudent,
> {
  matched: SayarCheckMatchedSubmission<T>[]
  unmatched: SayarCheckUnmatchedSubmission[]
}

function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase()
}

/**
 * Matches submissions to SayarLog learners. `studentRef` is matched against
 * both `student.studentCode` and `student.id` first (exact, trimmed), then a
 * case-insensitive `studentName` match.
 */
export function matchSubmissionsToStudents<T extends SayarCheckStudent>(
  submissions: readonly SayarCheckSubmission[],
  students: readonly T[],
): SayarCheckMatchResult<T> {
  const matched: SayarCheckMatchedSubmission<T>[] = []
  const unmatched: SayarCheckUnmatchedSubmission[] = []

  submissions.forEach((submission) => {
    const ref = submission.studentRef?.trim()
    if (ref) {
      const byRef = students.find((student) => {
        const code = student.studentCode?.trim()
        return student.id.trim() === ref || (code ? code === ref : false)
      })
      if (byRef) {
        matched.push({ submission, student: byRef, matchedBy: 'studentRef' })
        return
      }
    }

    const nameKey = normalizeName(submission.studentName)
    if (nameKey) {
      const byName = students.find(
        (student) =>
          normalizeName(student.name) === nameKey ||
          (student.nameMy ? normalizeName(student.nameMy) === nameKey : false),
      )
      if (byName) {
        matched.push({ submission, student: byName, matchedBy: 'studentName' })
        return
      }
    }

    const label = submission.studentName || 'Unnamed learner'
    const refLabel = submission.studentRef ? ` (ref ${submission.studentRef})` : ''
    unmatched.push({
      submission,
      warning: `No SayarLog student matched “${label}”${refLabel}.`,
    })
  })

  return { matched, unmatched }
}

/* ---------------------------- import helpers ----------------------------- */

export function sayarCheckSourceTag(examId: string): string {
  return `sayarcheck:${examId}`
}

export function sayarCheckSubmissionKey(
  examId: string,
  studentRef: string | null | undefined,
  submittedAt: string,
): string {
  return `${examId}::${studentRef?.trim() ?? ''}::${submittedAt.trim()}`
}

export function sayarCheckSubmissionKeyFor(
  submission: SayarCheckSubmission,
): string {
  return sayarCheckSubmissionKey(
    submission.examId,
    submission.studentRef,
    submission.submittedAt,
  )
}

/**
 * Stable auto-sync dedupe key: `source: sayarcheck:${examId}` + `submittedAt`.
 * Falls back to the legacy key when a submission has no timestamp.
 */
export function sayarCheckSourceSubmittedKey(
  examId: string,
  submittedAt: string,
): string {
  return `${sayarCheckSourceTag(examId)}::${submittedAt.trim()}`
}

export function sayarCheckDedupeKey(submission: SayarCheckSubmission): string {
  const submittedAt = submission.submittedAt.trim()
  return submittedAt
    ? sayarCheckSourceSubmittedKey(submission.examId, submittedAt)
    : sayarCheckSubmissionKeyFor(submission)
}

/** Removes duplicate live submissions by exam source + submittedAt. */
export function dedupeSayarCheckSubmissions(
  submissions: readonly SayarCheckSubmission[],
): SayarCheckSubmission[] {
  const seen = new Set<string>()
  const result: SayarCheckSubmission[] = []
  submissions.forEach((submission) => {
    const key = sayarCheckDedupeKey(submission)
    if (seen.has(key)) return
    seen.add(key)
    result.push(submission)
  })
  return result
}

export function formatSkillBreakdownSummary(
  skillBreakdown: Record<string, SayarCheckSkillStat>,
): string {
  return Object.entries(skillBreakdown)
    .filter(([, stat]) => stat.total > 0)
    .map(([key, stat]) => {
      const label = key
        .replace(/[_-]+/g, ' ')
        .replace(/\b\w/g, (letter) => letter.toUpperCase())
      const percent = Math.round((stat.earned / stat.total) * 100)
      return `${label} ${percent}% (${stat.earned}/${stat.total})`
    })
    .join(' · ')
}

function localDateInput(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return ''
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10)
  const date = new Date(trimmed)
  if (Number.isNaN(date.getTime())) return ''
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function sanitizeIdPart(value: string): string {
  return value
    .trim()
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
}

export function makeSayarCheckExamId(
  submission: SayarCheckSubmission,
  studentId?: string,
): string {
  const ref = sanitizeIdPart(submission.studentRef || studentId || 'student')
  const exam = sanitizeIdPart(submission.examId) || 'exam'
  const submitted = sanitizeIdPart(submission.submittedAt) || 'submission'
  return `sayarcheck-${exam}-${ref}-${submitted}`
}

export function hasImportedSubmission(
  exams: readonly ExamRecord[] | undefined,
  submission: SayarCheckSubmission,
  studentId?: string,
): boolean {
  const key = sayarCheckSubmissionKeyFor(submission)
  const id = makeSayarCheckExamId(submission, studentId)
  const source = sayarCheckSourceTag(submission.examId)
  const submittedAt = submission.submittedAt.trim()
  const dedupeKey = submittedAt
    ? sayarCheckSourceSubmittedKey(submission.examId, submittedAt)
    : ''
  return (exams ?? []).some(
    (exam) =>
      exam.sourceSubmissionKey === key ||
      (dedupeKey !== '' && exam.sourceSubmissionKey === dedupeKey) ||
      exam.id === id ||
      (exam.source === source &&
        (exam.id === id ||
          (submittedAt !== '' &&
            (exam.createdAt === submittedAt || exam.updatedAt === submittedAt)))),
  )
}

export interface BuildExamRecordOptions {
  now?: string
  cefrTag?: CEFRLevel
  id?: string
}

/**
 * Converts a matched SayarCheck submission into a SayarLog `ExamRecord`,
 * preserving the raw score, percentage, skill breakdown summary and source tag.
 */
export function buildExamRecordFromSubmission(
  submission: SayarCheckSubmission,
  student: Pick<Student, 'id' | 'name'> & {
    level?: CEFRLevel
    targetLevel?: CEFRLevel
  },
  options: BuildExamRecordOptions = {},
): ExamRecord {
  const now = options.now ?? new Date().toISOString()
  const date = localDateInput(submission.submittedAt) || now.slice(0, 10)
  const summary = formatSkillBreakdownSummary(submission.skillBreakdown)
  const statusLabel =
    submission.status === 'pending_review'
      ? 'Pending teacher review'
      : 'Graded'
  const feedbackParts = [
    summary ? `Skill breakdown: ${summary}` : '',
    `SayarCheck · ${submission.title} · ${statusLabel}`,
  ].filter(Boolean)

  return {
    id: options.id ?? makeSayarCheckExamId(submission, student.id),
    name: (submission.title || 'SayarCheck exam').slice(0, 160),
    date,
    skillOrScope:
      submission.mode === 'quiz'
        ? 'Quiz'
        : submission.mode === 'exam'
          ? 'Exam'
          : submission.mode || 'Exam',
    score: submission.score,
    ...(submission.totalPossibleScore > 0
      ? { maxScore: submission.totalPossibleScore }
      : {}),
    percentage: clamp(Math.round(submission.percentage), 0, 100),
    cefrTag:
      options.cefrTag ?? student.targetLevel ?? student.level ?? 'A1.1',
    feedback: feedbackParts.join(' · ').slice(0, 800),
    source: sayarCheckSourceTag(submission.examId),
    sourceSubmissionKey: sayarCheckDedupeKey(submission),
    ...(Object.keys(submission.skillBreakdown).length > 0
      ? { skillBreakdown: submission.skillBreakdown }
      : {}),
    createdAt: submission.submittedAt || now,
    updatedAt: now,
  }
}

export type SayarCheckMergeStudent = SayarCheckStudent & {
  level?: CEFRLevel
  targetLevel?: CEFRLevel
  exams?: ExamRecord[]
  examTombstones?: Record<string, string>
}

export interface SayarCheckMergePlan<
  T extends SayarCheckMergeStudent = SayarCheckMergeStudent,
> {
  student: T
  /** Newly normalized exam records not yet present on the learner. */
  records: ExamRecord[]
  /** Complete next exams array ready for `updateStudent(student.id, { exams: nextExams })`. */
  nextExams: ExamRecord[]
}

/**
 * Pure auto-sync planner. Matches live SayarCheck submissions to SayarLog
 * learners (studentRef first, then case-insensitive name), normalizes new ones
 * into exam records, and skips duplicates by `source: sayarcheck:${examId}` +
 * `submittedAt` (plus tombstoned records).
 */
export function buildSayarCheckMergePlans<T extends SayarCheckMergeStudent>(
  submissions: readonly SayarCheckSubmission[],
  students: readonly T[],
  options: BuildExamRecordOptions = {},
): SayarCheckMergePlan<T>[] {
  const { matched } = matchSubmissionsToStudents(
    dedupeSayarCheckSubmissions(submissions),
    students,
  )
  const plans = new Map<string, { student: T; records: ExamRecord[] }>()

  matched.forEach(({ submission, student }) => {
    const planned = plans.get(student.id)
    const knownExams = [...(student.exams ?? []), ...(planned?.records ?? [])]
    if (hasImportedSubmission(knownExams, submission, student.id)) return

    const record = buildExamRecordFromSubmission(submission, student, options)
    if (student.examTombstones?.[record.id]) return
    if (planned) planned.records.push(record)
    else plans.set(student.id, { student, records: [record] })
  })

  return [...plans.values()].map(({ student, records }) => ({
    student,
    records,
    nextExams: [...(student.exams ?? []), ...records],
  }))
}
