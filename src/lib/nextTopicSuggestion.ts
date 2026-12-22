import { SKILL_META } from '../data/cefr'
import type { SessionLog, Skill, Student, SubskillCheck, TrafficLight } from '../types'
import { canonicalizeSubskillCheck } from './assessmentChecklist'
import { overdueHomework, pendingHomework } from './homework'
import { scoredSessions, sessionsForStudent, skillAverages, sortSessionsDesc } from './progress'
import { todayInputValue } from './utils'

export type SuggestionSignalKind =
  | 'stuck'
  | 'carryover'
  | 'homework'
  | 'lowest-skill'
  | 'focus-skill'
  | 'level'
  | 'repeat-guard'

export interface TopicSuggestionSignal {
  kind: SuggestionSignalKind
  label: string
}

export interface TopicSuggestion {
  topic: string
  /** Short human-readable explanation shown behind "Why this?" */
  reason: string
  signals: TopicSuggestionSignal[]
  /** True when the suggestion intentionally revisits a known gap */
  review: boolean
}

export interface StuckSubskill {
  id: string
  skill: Skill
  label: string
  prompt: string
  rating: TrafficLight
  /** Number of recent sessions where the sub-skill stayed red/yellow */
  sessions: number
}

function normalizeTopic(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ')
}

/**
 * Sub-skills stuck on red/yellow for 3+ sessions in a row (among sessions that
 * assessed that sub-skill, newest → oldest).
 */
export function stuckSubskills(sessions: SessionLog[], threshold = 3): StuckSubskill[] {
  const desc = sortSessionsDesc(scoredSessions(sessions))
  const streaks = new Map<
    string,
    {
      check: SubskillCheck
      count: number
      stopped: boolean
    }
  >()

  desc.forEach((session) => {
    const seen = new Set<string>()
    ;(session.subskillChecks ?? []).forEach((rawCheck) => {
      const check = canonicalizeSubskillCheck(rawCheck)
      const key = `${check.skill}|${check.id}`
      if (seen.has(key)) return
      seen.add(key)
      const state = streaks.get(key)
      if (!state) {
        streaks.set(key, {
          check,
          count: check.rating === 'red' || check.rating === 'yellow' ? 1 : 0,
          stopped: check.rating === 'green',
        })
        return
      }
      if (state.stopped) return
      if (check.rating === 'red' || check.rating === 'yellow') {
        state.count += 1
        state.check = check
      } else {
        state.stopped = true
      }
    })
  })

  return [...streaks.values()]
    .filter((state) => state.count >= threshold)
    .map((state) => ({
      id: state.check.id,
      skill: state.check.skill,
      label: state.check.label,
      prompt: state.check.prompt,
      rating: state.check.rating,
      sessions: state.count,
    }))
    .sort((a, b) => b.sessions - a.sessions || a.label.localeCompare(b.label))
}

interface Candidate {
  topic: string
  signal: TopicSuggestionSignal
  review: boolean
}

function skillSuggestionText(skill: Skill): string {
  return SKILL_META[skill].example
}

/**
 * Deterministic next-topic suggestion with an explainable "why".
 *
 * Priority:
 *  1. Sub-skills stuck red/yellow for 3+ sessions
 *  2. Red/yellow sub-skills carried over from the last rated session
 *  3. Overdue / unreviewed homework
 *  4. Lowest-scoring assessed skill
 *  5. Learner focus skills and CEFR level
 *
 * Exact repeats of the last taught topic are avoided unless the suggestion is
 * explicitly marked as a review of a known gap.
 */
export function suggestNextTopic(
  student: Student,
  sessions: SessionLog[],
  today: string = todayInputValue(),
): TopicSuggestion {
  const own = sessionsForStudent(sessions, student.id)
  const scoredDesc = sortSessionsDesc(scoredSessions(own))
  const signals: TopicSuggestionSignal[] = []
  const candidates: Candidate[] = []

  // 1. Stuck sub-skills (3+ sessions)
  const stuck = stuckSubskills(own)
  if (stuck.length > 0) {
    const top = stuck[0]
    candidates.push({
      topic: `Scaffolded retry — ${top.label} (${top.skill})`,
      signal: {
        kind: 'stuck',
        label: `${top.label} stuck red/yellow for ${top.sessions} sessions`,
      },
      review: true,
    })
    signals.push({
      kind: 'stuck',
      label: `${top.label} has stayed red/yellow for ${top.sessions} sessions`,
    })
  }

  // 2. Red / yellow sub-skills carried over from the last rated session
  const lastRated = scoredDesc.find((session) => (session.subskillChecks?.length ?? 0) > 0)
  const carryover = (lastRated?.subskillChecks ?? [])
    .map(canonicalizeSubskillCheck)
    .filter((check) => check.rating === 'red' || check.rating === 'yellow')
    .filter((check, index, list) => {
      const key = `${check.skill}|${check.id}`
      return list.findIndex((item) => `${item.skill}|${item.id}` === key) === index
    })
  if (carryover.length > 0) {
    const top = carryover[0]
    candidates.push({
      topic: `${top.label} — quick re-teach & check (${top.skill})`,
      signal: {
        kind: 'carryover',
        label: `${carryover.length} red/yellow sub-skill${carryover.length === 1 ? '' : 's'} carried over from the last class`,
      },
      review: true,
    })
  }

  // 3. Overdue / pending homework
  const overdue = overdueHomework(student.homework, today)
  const pending = pendingHomework(student.homework, today)
  const homework = overdue[0] ?? pending[0]
  if (homework) {
    const skillTag = homework.linkedSkill ? `${homework.linkedSkill}: ` : ''
    candidates.push({
      topic: `${skillTag}Homework follow-up — ${homework.title}`,
      signal: {
        kind: 'homework',
        label: overdue.length > 0
          ? `${overdue.length} overdue homework item${overdue.length === 1 ? '' : 's'} to review`
          : `Homework “${homework.title}” still unreviewed`,
      },
      review: true,
    })
  }

  // 4. Lowest-scoring assessed skill
  const assessed = skillAverages(own)
    .filter((stat): stat is typeof stat & { average: number } => stat.average !== null)
    .sort((a, b) => a.average - b.average)
  const lowest = assessed[0] ?? null
  if (lowest) {
    candidates.push({
      topic: `${lowest.skill} boost — ${skillSuggestionText(lowest.skill)}`,
      signal: {
        kind: 'lowest-skill',
        label: `Lowest assessed skill is ${lowest.skill} at ${lowest.average}%`,
      },
      review: lowest.average < 65,
    })
  }

  // 5. Focus skills and CEFR level
  const focus = student.focusSkills?.[0] ?? null
  if (focus) {
    candidates.push({
      topic: `${focus} next step — ${skillSuggestionText(focus)}`,
      signal: {
        kind: 'focus-skill',
        label: `${focus} is a focus skill for ${student.level} → ${student.targetLevel}`,
      },
      review: false,
    })
  }
  const levelSkill = focus ?? lowest?.skill ?? 'Speaking'
  candidates.push({
    topic: `${student.targetLevel} bridge — ${skillSuggestionText(levelSkill)}`,
    signal: {
      kind: 'level',
      label: `Built from CEFR pathway ${student.level} → ${student.targetLevel}`,
    },
    review: false,
  })

  const lastLoggedTopic = own.find((session) => session.lessonTopic?.trim())?.lessonTopic ?? ''
  const loggedTopics = new Set(
    own
      .map((session) => normalizeTopic(session.lessonTopic ?? ''))
      .filter((topic) => topic.length > 0),
  )
  const lastTopicKey = normalizeTopic(lastLoggedTopic)

  // Pick the highest-priority candidate; avoid repeating an already logged topic
  // unless it is marked as a review (and even then prefix it clearly).
  let chosen: Candidate | null = null
  for (const candidate of candidates) {
    const key = normalizeTopic(candidate.topic)
    const repeatsLast = lastTopicKey.length > 0 && key === lastTopicKey
    const repeatsLogged = loggedTopics.has(key)
    if ((repeatsLast || repeatsLogged) && !candidate.review) continue
    chosen = candidate
    if (repeatsLast && candidate.review) {
      chosen = { ...candidate, topic: `Review: ${candidate.topic}` }
    }
    break
  }
  // Fallback when every candidate was filtered out by the repeat guard.
  if (!chosen) {
    const fallback = candidates[0]
    chosen = fallback
      ? { ...fallback, topic: `${fallback.topic} (next step)` }
      : {
          topic: `${student.targetLevel} bridge — Speaking confidence`,
          signal: {
            kind: 'level',
            label: `Built from CEFR pathway ${student.level} → ${student.targetLevel}`,
          },
          review: false,
        }
  }

  const topSignals = [chosen.signal, ...signals.filter((s) => s.kind !== chosen?.signal.kind)]
  if (lastTopicKey.length > 0) {
    topSignals.push({
      kind: 'repeat-guard',
      label: `Avoids repeating “${lastLoggedTopic.trim()}” unless marked as review`,
    })
  }

  const reasonParts = topSignals.slice(0, 3).map((signal) => signal.label)
  return {
    topic: chosen.topic,
    reason: reasonParts.join(' · '),
    signals: topSignals,
    review: chosen.review,
  }
}
