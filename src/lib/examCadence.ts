import type { ExamRecord, School, SessionLog, Student } from '../types'

export const DEFAULT_EXAM_INTERVAL = 8
export const MIN_EXAM_INTERVAL = 1
export const MAX_EXAM_INTERVAL = 52

/** Clamp / validate a teacher-entered exam cadence (sessions between exams). */
export function normalizeExamInterval(value: unknown): number | undefined {
  if (value === '' || value === null || value === undefined) return undefined
  const numeric = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(numeric)) return undefined
  const rounded = Math.round(numeric)
  if (rounded < MIN_EXAM_INTERVAL || rounded > MAX_EXAM_INTERVAL) return undefined
  return rounded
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
  /** Sessions logged after the latest exam / milestone reset. */
  sessionsSince: number
  /** Sessions still needed before the next exam is due (0 when due). */
  remaining: number
  due: boolean
  upcoming: boolean
  lastExamDate: string | null
  resetDate: string | null
  anchorDate: string | null
  examCount: number
}

function latestExamDate(exams: readonly ExamRecord[] | undefined): string | null {
  if (!exams || exams.length === 0) return null
  return exams.reduce<string | null>(
    (latest, exam) => (!latest || exam.date > latest ? exam.date : latest),
    null,
  )
}

/**
 * Track sessions since the last exam. A milestone reset date lets the teacher
 * restart counting from today without deleting exam history.
 */
export function computeExamCadence(
  student: Pick<Student, 'id' | 'examInterval' | 'examMilestoneResetDate' | 'exams'> | null | undefined,
  school: Pick<School, 'examInterval'> | null | undefined,
  sessions: readonly SessionLog[],
  examsOverride?: readonly ExamRecord[],
): ExamCadenceStatus {
  const { interval, source } = resolveExamInterval(student, school)
  const exams = examsOverride ?? student?.exams ?? []
  const lastExamDate = latestExamDate(exams)
  const resetDate = student?.examMilestoneResetDate || null
  let anchorDate: string | null = null
  if (lastExamDate && resetDate) anchorDate = lastExamDate > resetDate ? lastExamDate : resetDate
  else anchorDate = lastExamDate ?? resetDate ?? null

  const ownSessions = student
    ? sessions.filter((session) => session.studentId === student.id)
    : []
  const sessionsSince = ownSessions.filter(
    (session) => !anchorDate || session.date > anchorDate,
  ).length
  const remaining = Math.max(0, interval - sessionsSince)
  return {
    interval,
    source,
    sessionsSince,
    remaining,
    due: sessionsSince >= interval,
    upcoming: sessionsSince < interval && remaining <= 2,
    lastExamDate,
    resetDate,
    anchorDate,
    examCount: exams.length,
  }
}
