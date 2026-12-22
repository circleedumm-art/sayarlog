import { levelIndex } from '../data/cefr'
import type { CEFRLevel, ExamRecord } from '../types'

export type ExamTargetRelation = 'below' | 'at' | 'above'

export interface ExamSummary {
  count: number
  latest: ExamRecord | null
  previous: ExamRecord | null
  average: number | null
  /** Latest percentage minus the previous exam (null with fewer than 2) */
  delta: number | null
  trend: 'up' | 'down' | 'flat' | null
  /** Most recent exam scored against the learner's target level */
  relation: ExamTargetRelation | null
}

export function sortExamsDesc(exams: readonly ExamRecord[] | undefined): ExamRecord[] {
  return [...(exams ?? [])].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
  )
}

export function sortExamsAsc(exams: readonly ExamRecord[] | undefined): ExamRecord[] {
  return [...(exams ?? [])].sort(
    (a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt),
  )
}

export function examPercentage(exam: ExamRecord): number {
  if (Number.isFinite(exam.percentage)) return exam.percentage
  if (
    typeof exam.score === 'number' &&
    typeof exam.maxScore === 'number' &&
    exam.maxScore > 0
  ) {
    return Math.round((exam.score / exam.maxScore) * 100)
  }
  if (typeof exam.score === 'number') return Math.round(exam.score)
  return 0
}

export function compareExamToTarget(
  exam: ExamRecord,
  targetLevel: CEFRLevel,
): ExamTargetRelation {
  const examIndex = levelIndex(exam.cefrTag)
  const targetIndex = levelIndex(targetLevel)
  if (examIndex < targetIndex) return 'below'
  if (examIndex > targetIndex) return 'above'
  return 'at'
}

export function examsMatchingRelation(
  exams: readonly ExamRecord[] | undefined,
  targetLevel: CEFRLevel,
  relation: 'all' | ExamTargetRelation,
): ExamRecord[] {
  const sorted = sortExamsDesc(exams)
  if (relation === 'all') return sorted
  return sorted.filter((exam) => compareExamToTarget(exam, targetLevel) === relation)
}

/** Chronological exam percentages for a compact trend strip. */
export function examTrendPoints(
  exams: readonly ExamRecord[] | undefined,
  limit = 8,
): Array<{ date: string; percentage: number; cefrTag: CEFRLevel }> {
  return sortExamsAsc(exams)
    .slice(-limit)
    .map((exam) => ({
      date: exam.date,
      percentage: examPercentage(exam),
      cefrTag: exam.cefrTag,
    }))
}

export function summarizeExams(
  exams: readonly ExamRecord[] | undefined,
  targetLevel?: CEFRLevel,
): ExamSummary | null {
  const sorted = sortExamsDesc(exams)
  if (sorted.length === 0) return null
  const latest = sorted[0]
  const previous = sorted[1] ?? null
  const values = sorted.map((exam) => examPercentage(exam))
  const average = Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
  const delta = previous ? examPercentage(latest) - examPercentage(previous) : null
  const trend =
    delta === null ? null : delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat'
  return {
    count: sorted.length,
    latest,
    previous,
    average,
    delta,
    trend,
    relation: targetLevel ? compareExamToTarget(latest, targetLevel) : null,
  }
}
