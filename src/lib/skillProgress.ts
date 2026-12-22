import { nextLevel } from '../data/cefr'
import type { CEFRLevel, ExamRecord, SessionLog, Skill, Student } from '../types'
import { compareExamToTarget, sortExamsDesc } from './exams'
import {
  scoredSessions,
  sessionsForStudent,
  skillAverages,
  sortSessionsDesc,
} from './progress'
import { clamp } from './utils'

export interface TrackedSkillDelta {
  skill: Skill
  first: number
  latest: number
  delta: number
  count: number
  history: Array<{ date: string; score: number }>
}

/**
 * Before/after comparison of the first vs latest tracked score for every skill
 * that has been assessed. Untracked skills are absent — never zero-filled.
 */
export function trackedSkillDeltas(
  sessions: SessionLog[],
): Partial<Record<Skill, TrackedSkillDelta>> {
  const scored = sortSessionsDesc(scoredSessions(sessions)).reverse()
  const result: Partial<Record<Skill, TrackedSkillDelta>> = {}
  skillAverages(sessions).forEach((stat) => {
    if (stat.count === 0) return
    const history = scored.flatMap((session) => {
      const percentage = session.skillPercentages?.[stat.skill]
      if (typeof percentage === 'number' && Number.isFinite(percentage)) {
        return [{ date: session.date, score: percentage }]
      }
      if (
        session.skill === stat.skill &&
        typeof session.score === 'number' &&
        Number.isFinite(session.score)
      ) {
        return [{ date: session.date, score: session.score }]
      }
      return []
    })
    if (history.length === 0) return
    const first = history[0].score
    const latest = history[history.length - 1].score
    result[stat.skill] = {
      skill: stat.skill,
      first,
      latest,
      delta: latest - first,
      count: history.length,
      history,
    }
  })
  return result
}

export type ReadinessStatus = 'starting' | 'building' | 'approaching' | 'ready'

export interface CefrReadiness {
  status: ReadinessStatus
  label: string
  detail: string
  /** 0–100 readiness signal (not a formal CEFR score) */
  percent: number
  activeSkills: number
  targetLevel: CEFRLevel
  nextLevel: CEFRLevel | null
}

/**
 * Subtle CEFR readiness indicator from tracked skills, recent trend and exams.
 * Deterministic and deliberately conservative — it is a coaching hint, not a
 * certification.
 */
export function cefrReadiness(
  student: Student,
  sessions: SessionLog[],
  exams?: readonly ExamRecord[],
): CefrReadiness {
  const own = sessionsForStudent(sessions, student.id)
  const scored = sortSessionsDesc(scoredSessions(own))
  const next = nextLevel(student.level)
  const focus = student.focusSkills ?? []
  const stats = skillAverages(own).filter((stat) => stat.average !== null)
  const focusStats = focus.length > 0
    ? stats.filter((stat) => focus.includes(stat.skill))
    : []
  const active = focusStats.length > 0 ? focusStats : stats

  if (scored.length === 0 || active.length === 0) {
    return {
      status: 'starting',
      label: `Awaiting first check-in for ${student.targetLevel}`,
      detail: 'Log a scored session to see a CEFR readiness signal.',
      percent: 0,
      activeSkills: 0,
      targetLevel: student.targetLevel,
      nextLevel: next,
    }
  }

  const skillAverage =
    active.reduce((sum, stat) => sum + (stat.average ?? 0), 0) / active.length
  const recent = scored.slice(0, 3)
  const recentAverage =
    recent.reduce((sum, session) => sum + (session.overallPercentage ?? session.score), 0) /
    recent.length
  const latest = scored[0]?.overallPercentage ?? scored[0]?.score ?? 0

  const checks = recent.flatMap((session) => session.subskillChecks ?? [])
  const rated = checks.filter((check) => check.rating)
  const greenRatio =
    rated.length > 0
      ? rated.filter((check) => check.rating === 'green').length / rated.length
      : 0

  // A recent exam at or above the target level is a strong readiness signal.
  const latestExam = sortExamsDesc(exams)[0]
  const examBoost = latestExam
    ? compareExamToTarget(latestExam, student.targetLevel) === 'at' ||
      compareExamToTarget(latestExam, student.targetLevel) === 'above'
      ? 8
      : 0
    : 0

  const percent = clamp(
    Math.round(skillAverage * 0.5 + recentAverage * 0.3 + latest * 0.2 + greenRatio * 12 + examBoost),
    0,
    100,
  )

  const atOrAboveTarget = next === null
  let status: ReadinessStatus
  if (percent >= 82 && (greenRatio >= 0.5 || examBoost > 0)) status = 'ready'
  else if (percent >= 66) status = 'approaching'
  else if (percent >= 42) status = 'building'
  else status = 'building'

  if (status === 'ready') {
    return {
      status,
      label: atOrAboveTarget
        ? `At ${student.level} — ready for stretch tasks`
        : `Ready for the next step toward ${student.targetLevel}`,
      detail: `${active.length} tracked skill${active.length === 1 ? '' : 's'} · ${percent}% readiness signal${
        examBoost > 0 ? ' · latest exam at/above target' : ''
      }`,
      percent,
      activeSkills: active.length,
      targetLevel: student.targetLevel,
      nextLevel: next,
    }
  }
  if (status === 'approaching') {
    return {
      status,
      label: `Approaching ${student.targetLevel}`,
      detail: `${active.length} tracked skill${active.length === 1 ? '' : 's'} · ${percent}% readiness signal — keep closing one gap at a time.`,
      percent,
      activeSkills: active.length,
      targetLevel: student.targetLevel,
      nextLevel: next,
    }
  }
  return {
    status,
    label: `Building toward ${student.targetLevel}`,
    detail: `${active.length} tracked skill${active.length === 1 ? '' : 's'} · ${percent}% readiness signal${
      greenRatio > 0 ? ` · ${Math.round(greenRatio * 100)}% green checks recently` : ''
    }.`,
    percent,
    activeSkills: active.length,
    targetLevel: student.targetLevel,
    nextLevel: next,
  }
}
