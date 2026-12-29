import {
  type HomeworkRecord,
  type HomeworkStatus,
} from '../types'
import { todayInputValue } from './utils'

/** Overdue is derived whenever a non-reviewed item is past its due date. */
export function effectiveHomeworkStatus(
  record: HomeworkRecord,
  today: string = todayInputValue(),
): HomeworkStatus {
  if (record.status === 'reviewed') return 'reviewed'
  if (record.status === 'overdue') return 'overdue'
  if (record.dueDate && record.dueDate < today) return 'overdue'
  return record.status
}

/** One-tap cycle: assigned → submitted → reviewed → assigned (overdue → reviewed). */
export function nextHomeworkStatus(current: HomeworkStatus): HomeworkStatus {
  if (current === 'assigned') return 'submitted'
  if (current === 'submitted' || current === 'overdue') return 'reviewed'
  return 'assigned'
}

export function isUnreviewedHomework(
  record: HomeworkRecord,
  today: string = todayInputValue(),
): boolean {
  return effectiveHomeworkStatus(record, today) !== 'reviewed'
}

/** Unreviewed or overdue items to carry forward into the next-class strip. */
export function pendingHomework(
  records: readonly HomeworkRecord[] | undefined,
  today: string = todayInputValue(),
): HomeworkRecord[] {
  const order: Record<HomeworkStatus, number> = {
    overdue: 0,
    submitted: 1,
    assigned: 2,
    reviewed: 3,
  }
  return [...(records ?? [])]
    .filter((record) => record.deleted !== true && isUnreviewedHomework(record, today))
    .sort((a, b) => {
      const left = effectiveHomeworkStatus(a, today)
      const right = effectiveHomeworkStatus(b, today)
      return (
        order[left] - order[right] ||
        a.dueDate.localeCompare(b.dueDate) ||
        a.createdAt.localeCompare(b.createdAt)
      )
    })
}

export function overdueHomework(
  records: readonly HomeworkRecord[] | undefined,
  today: string = todayInputValue(),
): HomeworkRecord[] {
  return [...(records ?? [])]
    .filter(
      (record) => record.deleted !== true && effectiveHomeworkStatus(record, today) === 'overdue',
    )
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
}

/** Recent homework for report cards: unresolved first, then reviewed newest due. */
export function reportHomework(
  records: readonly HomeworkRecord[] | undefined,
  today: string = todayInputValue(),
  limit = 4,
): HomeworkRecord[] {
  const rank: Record<HomeworkStatus, number> = {
    overdue: 0,
    assigned: 1,
    submitted: 2,
    reviewed: 3,
  }
  return [...(records ?? [])]
    .filter((record) => record.deleted !== true)
    .sort((a, b) => {
      const left = effectiveHomeworkStatus(a, today)
      const right = effectiveHomeworkStatus(b, today)
      return (
        rank[left] - rank[right] ||
        b.dueDate.localeCompare(a.dueDate) ||
        b.createdAt.localeCompare(a.createdAt)
      )
    })
    .slice(0, limit)
}

/** Localized feedback text, falling back across languages when only one exists. */
export function homeworkFeedbackText(
  record: HomeworkRecord,
  lang: 'en' | 'my',
): string {
  const feedback = record.teacherFeedback
  if (!feedback) return ''
  if (lang === 'my') return feedback.my || feedback.en || ''
  return feedback.en || feedback.my || ''
}
