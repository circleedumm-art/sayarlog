import type { ExamRecord, School, SessionLog, Student } from '../types'

export const DEFAULT_EXAM_INTERVAL = 8
export const MIN_EXAM_INTERVAL = 1
export const MAX_EXAM_INTERVAL = 50

/** Clamp / validate a teacher-entered exam cadence (sessions between exams). */
export function normalizeExamInterval(value: unknown): number | undefined {
  if (value === '' || value === null || value === undefined) return undefined
  const numeric = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(numeric)) return undefined
  const rounded = Math.round(numeric)
  return Math.min(MAX_EXAM_INTERVAL, Math.max(MIN_EXAM_INTERVAL, rounded))
}

export type ExamIntervalSource = 'student' | 'group' | 'default'

/** Resolve the effective interval: student override → group default → 8. */
export function resolveExamInterval(
  student?: Pick<Student, 'examInterval'> | null,
  school?: Pick<School, 'examInterval'> | null,
): { interval: number; source: ExamIntervalSource } {
  const studentValue = normalizeExamInterval(student?.examInterval)
  if (studentValue) return { interval: studentValue, source: 'student' }
  const groupValue = normalizeExamInterval(school?.examInterval)
  if (groupValue) return { interval: groupValue, source: 'group' }
  return { interval: DEFAULT_EXAM_INTERVAL, source: 'default' }
}

export interface ExamCadenceStatus {
  interval: number
  source: ExamIntervalSource
  /** Sessions logged after the latest exam / milestone reset / exam session. */
  sessionsSince: number
  /** Compatibility alias for `sessionsSince`. */
  sessionsSinceLastExam: number
  /** Sessions still needed before the next exam is due (0 when due). */
  remaining: number
  due: boolean
  /** Compatibility alias for `due`. */
  isExamDue: boolean
  upcoming: boolean
  lastExamDate: string | null
  resetDate: string | null
  anchorDate: string | null
  examCount: number
}

interface Anchor {
  date: string
  createdAt: string
}

function compareAnchors(a: Anchor, b: Anchor): number {
  return a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt)
}

function latestAnchor(anchors: Anchor[]): Anchor | null {
  if (anchors.length === 0) return null
  return anchors.reduce((latest, current) =>
    compareAnchors(current, latest) > 0 ? current : latest,
  )
}

/**
 * Track sessions since the last exam. Exam records, sessions marked as exams
 * (`isExam`), and a milestone reset date all act as anchors. Counting restarts
 * from the newest anchor without deleting exam history.
 */
export function computeExamCadence(
  student: Pick<Student, 'id' | 'examInterval' | 'examMilestoneResetDate' | 'exams'> | null | undefined,
  school: Pick<School, 'examInterval'> | null | undefined,
  sessions: readonly SessionLog[],
  examsOverride?: readonly ExamRecord[],
): ExamCadenceStatus {
  const { interval, source } = resolveExamInterval(student, school)
  const exams = examsOverride ?? student?.exams ?? []
  const resetDate = student?.examMilestoneResetDate || null

  const ownSessions = student
    ? sessions
        .filter((session) => session.studentId === student.id)
        .slice()
        .sort((a, b) =>
          a.date.localeCompare(b.date) || (a.createdAt ?? '').localeCompare(b.createdAt ?? ''),
        )
    : []

  const anchors: Anchor[] = []
  exams.forEach((exam) => {
    anchors.push({ date: exam.date, createdAt: exam.createdAt ?? '' })
  })
  ownSessions.forEach((session) => {
    if (session.isExam) {
      anchors.push({ date: session.date, createdAt: session.createdAt ?? '' })
    }
  })
  if (resetDate) {
    // A milestone reset restarts counting from the day after the reset date so
    // sessions logged on that day are not counted.
    anchors.push({ date: resetDate, createdAt: '\uffff' })
  }

  const anchor = latestAnchor(anchors)
  const anchorDate = anchor?.date ?? null
  const lastExamDate = latestAnchor(
    exams.map((exam) => ({ date: exam.date, createdAt: exam.createdAt ?? '' })),
  )?.date ?? null

  const sessionsSince = anchor
    ? ownSessions.filter((session) => {
        const key: Anchor = { date: session.date, createdAt: session.createdAt ?? '' }
        return compareAnchors(key, anchor) > 0
      }).length
    : ownSessions.length

  const remaining = Math.max(0, interval - sessionsSince)
  const due = sessionsSince >= interval
  return {
    interval,
    source,
    sessionsSince,
    sessionsSinceLastExam: sessionsSince,
    remaining,
    due,
    isExamDue: due,
    upcoming: sessionsSince < interval && remaining <= 2,
    lastExamDate,
    resetDate,
    anchorDate,
    examCount: exams.length,
  }
}
