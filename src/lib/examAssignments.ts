import type { ExamAssignment, SayarCheckTest } from '../types'

const FALLBACK_SAYARCHECK_BASE_URL = 'https://sayar-check.vercel.app'
const CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._~-]*$/

export type ParsedExamLink = {
  kind: 'shareCode' | 'testId' | 'bare'
  value: string
}

export type ExamLinkMatchResult =
  | { ok: true; test: SayarCheckTest; shareCode: string }
  | {
      ok: false
      reason: 'invalid' | 'not_found' | 'ambiguous'
      message: string
    }

export interface SayarCheckLinkContext {
  baseUrl: string
  studentId: string
  studentCode: string
  sessionId: string
  returnTo: string
}

export interface FirstAttemptUpdate {
  attemptId: string
  score?: number | null
  maxScore?: number | null
  percentage?: number | null
  status?: 'submitted' | 'checked'
  updatedAt?: string
}

export interface FirstAttemptUpdateResult {
  assignment: ExamAssignment
  applied: boolean
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function decode(value: string): string {
  try {
    return decodeURIComponent(value).trim()
  } catch {
    return ''
  }
}

function cleanPastedValue(input: string): string {
  let raw = typeof input === 'string' ? input.trim() : ''
  while (raw.length >= 2) {
    const first = raw[0]
    const last = raw[raw.length - 1]
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
      raw = raw.slice(1, -1).trim()
    } else {
      break
    }
  }
  return raw
}

function validCode(value: string): string {
  return value.length <= 200 && CODE_PATTERN.test(value) ? value : ''
}

function valueFromUrl(url: URL): ParsedExamLink | null {
  const segments = url.pathname
    .split('/')
    .filter(Boolean)
    .map((segment) => decode(segment))
  if (segments.some((segment) => !segment)) return null

  const tIndex = segments.findIndex((segment) => segment.toLowerCase() === 't')
  if (tIndex >= 0) {
    const value = validCode(segments[tIndex + 1] ?? '')
    return value ? { kind: 'shareCode', value } : null
  }

  const builderIndex = segments.findIndex(
    (segment) => segment.toLowerCase() === 'builder',
  )
  if (builderIndex >= 0) {
    const candidate = segments[builderIndex + 1] ?? ''
    if (candidate.toLowerCase() === 'new') return null
    const value = validCode(candidate)
    return value ? { kind: 'testId', value } : null
  }

  return null
}

/**
 * Accepts a bare share code (`EXM509`), a `/t/{shareCode}` URL, or a
 * `/builder/{testId}` URL. Query strings and fragments are ignored, and
 * unrelated paths are rejected rather than guessed from their last segment.
 */
export function extractShareCodeOrTestId(input: string): ParsedExamLink | null {
  const raw = cleanPastedValue(input)
  if (!raw) return null

  if (/^[a-z][a-z0-9+.-]*:/i.test(raw) || raw.startsWith('/')) {
    let url: URL
    try {
      url = new URL(raw, 'https://sayarlog.invalid')
    } catch {
      return null
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    return valueFromUrl(url)
  }

  const withoutQuery = raw.split(/[?#]/, 1)[0]
  const value = validCode(decode(withoutQuery))
  return value ? { kind: 'bare', value } : null
}

function testShareCode(test: SayarCheckTest): string {
  const direct = text(test.shareCode)
  if (direct) return direct
  const parsed = extractShareCodeOrTestId(text(test.shareUrl))
  return parsed?.kind === 'shareCode' ? parsed.value : ''
}

function uniqueTests(tests: SayarCheckTest[]): SayarCheckTest[] {
  const seen = new Set<string>()
  return tests.filter((test) => {
    if (!test.id || seen.has(test.id)) return false
    seen.add(test.id)
    return true
  })
}

function successfulMatches(
  parsed: ParsedExamLink,
  matches: SayarCheckTest[],
): ExamLinkMatchResult {
  const found = uniqueTests(matches)
  if (found.length === 0) {
    return {
      ok: false,
      reason: 'not_found',
      message: `No exam matching “${parsed.value}” was found in your SayarCheck account.`,
    }
  }
  if (found.length > 1) {
    return {
      ok: false,
      reason: 'ambiguous',
      message: `More than one exam matches “${parsed.value}”. Paste its full share or builder link.`,
    }
  }
  const test = found[0]
  const shareCode =
    testShareCode(test) || (parsed.kind === 'shareCode' ? parsed.value : '')
  return { ok: true, test, shareCode }
}

/** Resolves a parsed exam link against the teacher's live SayarCheck tests. */
export function matchExamTest(
  parsed: ParsedExamLink | null,
  tests: SayarCheckTest[],
): ExamLinkMatchResult {
  if (!parsed) {
    return {
      ok: false,
      reason: 'invalid',
      message: 'Paste a SayarCheck exam link or a share code such as EXM509.',
    }
  }

  const needle = parsed.value.toLowerCase()
  const byId = (test: SayarCheckTest) => test.id.trim().toLowerCase() === needle
  const byShareCode = (test: SayarCheckTest) =>
    testShareCode(test).toLowerCase() === needle

  if (parsed.kind === 'shareCode') {
    return successfulMatches(parsed, tests.filter(byShareCode))
  }

  if (parsed.kind === 'testId') {
    return successfulMatches(parsed, tests.filter(byId))
  }

  // A bare value could be either identifier. An exact test ID wins when both
  // interpretations point at different documents, but duplicates within the
  // winning interpretation are reported as ambiguous.
  const idMatches = tests.filter(byId)
  if (idMatches.length > 0) return successfulMatches(parsed, idMatches)
  return successfulMatches(parsed, tests.filter(byShareCode))
}

function normalizeBaseUrl(raw: string): string {
  const trimmed = typeof raw === 'string' ? raw.trim() : ''
  if (!trimmed || trimmed.startsWith('//')) return FALLBACK_SAYARCHECK_BASE_URL
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const url = new URL(candidate)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
      return FALLBACK_SAYARCHECK_BASE_URL
    }
    return `${url.origin}${url.pathname.replace(/\/+$/, '')}`
  } catch {
    return FALLBACK_SAYARCHECK_BASE_URL
  }
}

function queryString(entries: Array<[string, string]>): string {
  const params = new URLSearchParams()
  entries.forEach(([key, value]) => {
    if (value) params.set(key, value)
  })
  return params.toString()
}

function linkParts(context: SayarCheckLinkContext): {
  base: string
  studentId: string
  studentCode: string
  sessionId: string
  returnTo: string
} | null {
  const base = normalizeBaseUrl(context.baseUrl)
  const studentId = text(context.studentId)
  const studentCode = text(context.studentCode)
  const sessionId = text(context.sessionId)
  const returnTo = text(context.returnTo)
  if (!studentId || !studentCode || !sessionId || !returnTo) return null
  return { base, studentId, studentCode, sessionId, returnTo }
}

export function buildSayarLogReturnUrl(
  origin: string,
  studentId: string,
  sessionId?: string,
): string {
  const base = text(origin).replace(/\/+$/, '')
  const student = text(studentId)
  if (!base || !student) return ''
  const query = queryString([
    ['student', student],
    ['edit', text(sessionId)],
  ])
  return `${base}/log${query ? `?${query}` : ''}`
}

export function buildNewExamUrl(context: SayarCheckLinkContext): string {
  const parts = linkParts(context)
  if (!parts) return ''
  const query = queryString([
    ['source', 'sayarlog'],
    ['studentId', parts.studentId],
    ['studentCode', parts.studentCode],
    ['sessionId', parts.sessionId],
    ['returnTo', parts.returnTo],
  ])
  return `${parts.base}/builder/new?${query}`
}

export function buildEditExamUrl(
  context: SayarCheckLinkContext,
  testId: string,
): string {
  const parts = linkParts(context)
  const test = text(testId)
  if (!parts || !test) return ''
  const query = queryString([
    ['source', 'sayarlog'],
    ['returnTo', parts.returnTo],
  ])
  return `${parts.base}/builder/${encodeURIComponent(test)}?${query}`
}

export function buildExamShareUrl(
  baseUrl: string,
  shareCode: string,
  studentCode: string,
  assignmentId: string,
): string {
  const base = normalizeBaseUrl(baseUrl)
  const code = text(shareCode)
  const student = text(studentCode)
  const assignment = text(assignmentId)
  if (!code || !student || !assignment) return ''
  const query = queryString([
    ['studentRef', student],
    ['assign', assignment],
  ])
  return `${base}/t/${encodeURIComponent(code)}?${query}`
}

export function buildExamCheckUrl(
  context: SayarCheckLinkContext,
  testId: string,
  firstAttemptId: string | null,
): string {
  const parts = linkParts(context)
  const test = text(testId)
  const attempt = text(firstAttemptId)
  if (!parts || !test || !attempt) return ''
  const query = queryString([
    ['submission', attempt],
    ['returnTo', parts.returnTo],
  ])
  return `${parts.base}/results/${encodeURIComponent(test)}?${query}`
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function nullableNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return null
}

function nullableText(value: unknown): string | null {
  const result = text(value)
  return result || null
}

/** Normalizes a shared assignment document from Firestore. */
export function normalizeExamAssignment(
  id: string,
  value: unknown,
): ExamAssignment | null {
  const record = asRecord(value)
  const studentId = text(record.studentId)
  const testId = text(record.testId)
  if (!id || !studentId || !testId) return null

  const ownerId = text(record.ownerId)
  const sessionId = text(record.sessionId)
  const firstAttemptId = nullableText(record.firstAttemptId)
  const rawStatus = text(record.status).toLowerCase()
  const status: ExamAssignment['status'] =
    rawStatus === 'checked'
      ? 'checked'
      : rawStatus === 'submitted'
        ? 'submitted'
        : firstAttemptId
          ? 'submitted'
          : 'pending'
  const createdAt = text(record.createdAt)
  const updatedAt = text(record.updatedAt) || createdAt

  return {
    id,
    ownerId,
    studentId,
    studentCode: text(record.studentCode),
    ...(sessionId ? { sessionId } : {}),
    testId,
    shareCode: text(record.shareCode),
    title: text(record.title),
    firstAttemptId,
    score: nullableNumber(record.score),
    maxScore: nullableNumber(record.maxScore),
    percentage: nullableNumber(record.percentage),
    status,
    createdAt,
    updatedAt,
  }
}

/** Finds the most recently updated assignment for one student and session. */
export function findExamAssignment(
  assignments: ExamAssignment[],
  studentId: string,
  sessionId: string,
): ExamAssignment | null {
  if (!studentId || !sessionId) return null
  const matches = assignments.filter(
    (assignment) =>
      assignment.studentId === studentId && assignment.sessionId === sessionId,
  )
  if (matches.length === 0) return null
  return [...matches].sort((a, b) =>
    (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt),
  )[0]
}

export function getExamAssignmentStatusLabel(
  assignment: ExamAssignment,
): 'Pending' | 'Submitted' | 'Checked' {
  if (assignment.status === 'checked') return 'Checked'
  if (assignment.status === 'submitted' || assignment.firstAttemptId) return 'Submitted'
  return 'Pending'
}

export function getExamAssignmentScoreLabel(
  assignment: ExamAssignment,
): string | null {
  if (assignment.score === null || assignment.maxScore === null) return null
  if (assignment.maxScore <= 0) return null
  return `${assignment.score} / ${assignment.maxScore}`
}

export function hasExamAssignmentAttempt(
  assignment: ExamAssignment | null,
): boolean {
  return Boolean(assignment?.firstAttemptId)
}

/**
 * Applies an update only when it belongs to the first attempt. A later retake
 * is ignored, including its score and status, and the first attempt's score
 * can only be filled or revised by an update carrying that same attempt id.
 */
export function applyFirstAttemptUpdate(
  current: ExamAssignment,
  update: FirstAttemptUpdate,
): FirstAttemptUpdateResult {
  const attemptId = text(update.attemptId)
  if (!attemptId) return { assignment: current, applied: false }
  if (current.firstAttemptId && current.firstAttemptId !== attemptId) {
    return { assignment: current, applied: false }
  }

  const next: ExamAssignment = {
    ...current,
    firstAttemptId: current.firstAttemptId ?? attemptId,
  }
  let changed = !current.firstAttemptId

  const numericFields: Array<
    'score' | 'maxScore' | 'percentage'
  > = ['score', 'maxScore', 'percentage']
  numericFields.forEach((field) => {
    const value = update[field]
    if (value === undefined) return
    if (value === null) return
    if (typeof value !== 'number' || !Number.isFinite(value)) return
    if (next[field] !== value) {
      next[field] = value
      changed = true
    }
  })

  const statusRank: Record<ExamAssignment['status'], number> = {
    pending: 0,
    submitted: 1,
    checked: 2,
  }
  if (update.status && statusRank[update.status] > statusRank[next.status]) {
    next.status = update.status
    changed = true
  }
  if (next.firstAttemptId && next.status === 'pending') {
    next.status = 'submitted'
    changed = true
  }

  if (changed) {
    next.updatedAt = text(update.updatedAt) || current.updatedAt
  }
  return { assignment: changed ? next : current, applied: changed }
}
