import {
  ATTENDANCE_STATUSES,
  type AttendanceStatus,
  type School,
  type SessionLog,
  type Skill,
  type Student,
  type TrafficLight,
} from '../types'
import { SKILLS, getScoreBand } from '../data/cefr'
import {
  TRAFFIC_LIGHT_VALUES,
  countTrafficLights,
  type LightCounts,
} from '../data/subskillChecklists'
import { canonicalizeSubskillCheck } from './assessmentChecklist'
import { parseSchedule, weekdayFor } from './schedule'
import { average, parseISODate, toDateInput } from './utils'

export function sortSessionsAsc(sessions: SessionLog[]): SessionLog[] {
  return [...sessions].sort(
    (a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt),
  )
}

export function sortSessionsDesc(sessions: SessionLog[]): SessionLog[] {
  return [...sessions].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
  )
}

export function sessionsForStudent(sessions: SessionLog[], studentId: string): SessionLog[] {
  return sessions.filter((session) => session.studentId === studentId)
}

/* ----------------------------- attendance -------------------------------- */

/**
 * Attendance-only records (absent / excused or a register saved without rated
 * checks) are kept in history but never count towards score averages.
 */
export function isAttendanceOnly(session: SessionLog): boolean {
  if (session.attendanceOnly === true) return true
  return (
    (session.attendance === 'absent' || session.attendance === 'excused') &&
    (session.subskillChecks?.length ?? 0) === 0
  )
}

/** Only sessions that carry a scored assessment. */
export function scoredSessions(sessions: SessionLog[]): SessionLog[] {
  return sessions.filter((session) => !isAttendanceOnly(session))
}

export function sessionAttendance(session: SessionLog): AttendanceStatus {
  return session.attendance ?? 'present'
}

export interface AttendanceSummary {
  present: number
  late: number
  excused: number
  absent: number
  total: number
  /** Present + late */
  attended: number
  /** Percentage of entries marked present or late, or null when no entries */
  rate: number | null
}

export function summarizeAttendance(sessions: SessionLog[]): AttendanceSummary {
  const summary: AttendanceSummary = {
    present: 0,
    late: 0,
    excused: 0,
    absent: 0,
    total: 0,
    attended: 0,
    rate: null,
  }
  sessions.forEach((session) => {
    const status = sessionAttendance(session)
    if ((ATTENDANCE_STATUSES as readonly string[]).includes(status)) {
      summary[status] += 1
      summary.total += 1
    }
  })
  summary.attended = summary.present + summary.late
  summary.rate = summary.total > 0 ? Math.round((summary.attended / summary.total) * 100) : null
  return summary
}

/* -------------------------- multi-skill session helpers ------------------ */

/** Every skill assessed by this session (legacy single-skill entries fall back to `skill`). */
export function skillsForSession(session: SessionLog): Skill[] {
  if (Array.isArray(session.skills) && session.skills.length > 0) return session.skills
  return [session.skill]
}

export function sessionSkillsLabel(session: SessionLog): string {
  return skillsForSession(session).join(' + ')
}

/** Overall session percentage, falling back to the legacy `score`. */
export function sessionOverallPercentage(session: SessionLog): number {
  return typeof session.overallPercentage === 'number' && Number.isFinite(session.overallPercentage)
    ? session.overallPercentage
    : session.score
}

/**
 * Percentage for one skill inside a session. Legacy entries only have `score`
 * for their single `skill`; returns null when the skill was not assessed.
 */
export function sessionSkillPercentage(session: SessionLog, skill: Skill): number | null {
  if (isAttendanceOnly(session)) return null
  const percentage = session.skillPercentages?.[skill]
  if (typeof percentage === 'number' && Number.isFinite(percentage)) return percentage
  if (session.skill === skill && typeof session.score === 'number') return session.score
  return null
}

export function sessionAssessedSkills(session: SessionLog): Array<{ skill: Skill; percentage: number }> {
  if (isAttendanceOnly(session)) return []
  return skillsForSession(session)
    .map((skill) => ({ skill, percentage: sessionSkillPercentage(session, skill) }))
    .filter((entry): entry is { skill: Skill; percentage: number } => entry.percentage !== null)
}

export interface LightCountsSummary extends LightCounts {
  sessionsWithChecks: number
}

/** Aggregated traffic-light counts for one skill across a set of sessions. */
export function skillTrafficLightCounts(sessions: SessionLog[], skill: Skill): LightCountsSummary {
  const relevantSessions = sessions.filter((session) =>
    (session.subskillChecks ?? []).some((check) => check.skill === skill),
  )
  const checks = relevantSessions.flatMap((session) =>
    (session.subskillChecks ?? []).filter((check) => check.skill === skill),
  )
  return {
    ...countTrafficLights(checks),
    sessionsWithChecks: relevantSessions.length,
  }
}

/* --------------------------------- summaries ----------------------------- */

export interface StudentSummary {
  /** Every entry for the student (including attendance-only), newest first */
  sessions: SessionLog[]
  /** Scored sessions only, newest first */
  scored: SessionLog[]
  /** Scored session count */
  count: number
  /** All entries including attendance-only records */
  totalEntries: number
  /** Average overall percentage across scored sessions, or null when there are none */
  average: number | null
  latest: SessionLog | null
  lastDate: string | null
  attendance: AttendanceSummary
}

export function summarizeStudent(student: Student, sessions: SessionLog[]): StudentSummary {
  const own = sortSessionsDesc(sessionsForStudent(sessions, student.id))
  const scored = own.filter((session) => !isAttendanceOnly(session))
  const avg =
    scored.length > 0 ? average(scored.map((session) => sessionOverallPercentage(session))) : null
  return {
    sessions: own,
    scored,
    count: scored.length,
    totalEntries: own.length,
    average: avg === null ? null : Math.round(avg),
    latest: scored[0] ?? null,
    lastDate: own[0]?.date ?? null,
    attendance: summarizeAttendance(own),
  }
}

export interface SkillAverage {
  skill: Skill
  /** Average percentage for this skill across scored sessions that assessed it */
  average: number | null
  /** Most recent percentage for this skill */
  latest: number | null
  /** Number of scored sessions that assessed this skill */
  count: number
  band: ReturnType<typeof getScoreBand> | null
}

export function skillAverages(sessions: SessionLog[]): SkillAverage[] {
  const asc = sortSessionsAsc(scoredSessions(sessions))
  return SKILLS.map((skill) => {
    const scores = asc
      .map((session) => sessionSkillPercentage(session, skill))
      .filter((value): value is number => value !== null)
    const avg = scores.length > 0 ? Math.round(average(scores)) : null
    return {
      skill,
      average: avg,
      latest: scores.length > 0 ? scores[scores.length - 1] : null,
      count: scores.length,
      band: avg === null ? null : getScoreBand(avg),
    }
  })
}

/* ----------------------------- per-skill skill maps ---------------------- */

export interface SubskillMasteryPoint {
  id: string
  label: string
  /** Most recent traffic light for this sub-skill */
  latest: TrafficLight | null
  /** Average mastery 0–100 across all rated checks (red 0 · yellow 50 · green 100) */
  average: number | null
  /** Number of rated checks across sessions */
  checks: number
  /** Trend comparing the latest rating with the first recorded rating */
  trend: 'up' | 'down' | 'flat' | null
  /** Mastery percentage per session, oldest → newest */
  history: Array<{ date: string; percent: number; rating: TrafficLight }>
}

/**
 * Sub-skill mastery over time for one main skill. Only sub-skills that were
 * actually rated are returned — nothing is scored as 0 by default.
 */
export function skillSubskillMastery(sessions: SessionLog[], skill: Skill): SubskillMasteryPoint[] {
  const asc = sortSessionsAsc(scoredSessions(sessions))
  const groups = new Map<string, SubskillMasteryPoint>()

  asc.forEach((session) => {
    const seenInSession = new Set<string>()
    ;(session.subskillChecks ?? [])
      .filter((check) => check.skill === skill)
      .map(canonicalizeSubskillCheck)
      .forEach((check) => {
        if (seenInSession.has(check.id)) return
        seenInSession.add(check.id)
        const percent = Math.round(TRAFFIC_LIGHT_VALUES[check.rating] * 100)
        let point = groups.get(check.id)
        if (!point) {
          point = {
            id: check.id,
            label: check.label,
            latest: null,
            average: null,
            checks: 0,
            trend: null,
            history: [],
          }
          groups.set(check.id, point)
        }
        point.label = check.label
        point.latest = check.rating
        point.checks += 1
        point.history.push({ date: session.date, percent, rating: check.rating })
      })
  })

  return [...groups.values()]
    .map((point) => {
      const first = point.history[0]
      const last = point.history[point.history.length - 1]
      let trend: SubskillMasteryPoint['trend'] = null
      if (first && last && point.history.length > 1) {
        trend = last.percent > first.percent ? 'up' : last.percent < first.percent ? 'down' : 'flat'
      }
      return {
        ...point,
        average:
          point.history.length > 0
            ? Math.round(average(point.history.map((entry) => entry.percent)))
            : null,
        trend,
      }
    })
    .sort((a, b) => (b.average ?? 0) - (a.average ?? 0))
}

/** Percentage per scored session for one skill (oldest → newest). */
export function skillTrendPoints(
  sessions: SessionLog[],
  skill: Skill,
): Array<{ date: string; score: number }> {
  return sortSessionsAsc(scoredSessions(sessions)).flatMap((session) => {
    const percentage = sessionSkillPercentage(session, skill)
    return percentage === null ? [] : [{ date: session.date, score: percentage }]
  })
}

/* --------------------------------- schools ------------------------------- */

export interface SchoolSummary {
  school: School
  students: Student[]
  studentCount: number
  average: number | null
  sessionCount: number
  attendanceRate: number | null
}

export function summarizeSchools(
  schools: School[],
  students: Student[],
  sessions: SessionLog[],
): SchoolSummary[] {
  return schools.map((school) => {
    const members = students.filter((student) => student.schoolId === school.id)
    const memberIds = new Set(members.map((member) => member.id))
    const ownSessions = sessions.filter((session) => memberIds.has(session.studentId))
    const scored = scoredSessions(ownSessions)
    const avg =
      scored.length > 0
        ? Math.round(average(scored.map((session) => sessionOverallPercentage(session))))
        : null
    return {
      school,
      students: members,
      studentCount: members.length,
      average: avg,
      sessionCount: ownSessions.length,
      attendanceRate: summarizeAttendance(ownSessions).rate,
    }
  })
}

/** @deprecated Legacy alias — prefer `summarizeSchools`. */
export const summarizeGroups = summarizeSchools

export function overallAverage(sessions: SessionLog[]): number | null {
  const scored = scoredSessions(sessions)
  if (scored.length === 0) return null
  return Math.round(average(scored.map((session) => sessionOverallPercentage(session))))
}

/** Sessions logged within the last `days` calendar days (inclusive of today). */
/**
 * "Needs drilling" queue: learners with 2+ consecutive red ratings on the
 * same sub-skill (skill + label) across their most recent rated sessions.
 */
export function studentsNeedingDrilling(sessions: SessionLog[], recentLimit = 6): Set<string> {
  const byStudent = new Map<string, SessionLog[]>()
  scoredSessions(sessions).forEach((session) => {
    const list = byStudent.get(session.studentId) ?? []
    list.push(session)
    byStudent.set(session.studentId, list)
  })

  const result = new Set<string>()
  byStudent.forEach((own, studentId) => {
    const recent = sortSessionsDesc(own).slice(0, recentLimit)
    // Walk newest → oldest for each sub-skill; once a non-red rating is seen
    // the consecutive red streak is over for that sub-skill.
    const streaks = new Map<string, { reds: number; stopped: boolean }>()
    for (const session of recent) {
      const seenThisSession = new Set<string>()
      for (const rawCheck of session.subskillChecks ?? []) {
        const check = canonicalizeSubskillCheck(rawCheck)
        const key = `${check.skill}|${check.id}`
        if (seenThisSession.has(key)) continue
        seenThisSession.add(key)
        const streak = streaks.get(key) ?? { reds: 0, stopped: false }
        if (streak.stopped) continue
        if (check.rating === 'red') {
          streak.reds += 1
          if (streak.reds >= 2) result.add(studentId)
        } else {
          streak.stopped = true
        }
        streaks.set(key, streak)
      }
    }
  })
  return result
}

export function sessionsWithinDays(sessions: SessionLog[], days: number): SessionLog[] {
  const cutoff = new Date()
  cutoff.setHours(0, 0, 0, 0)
  cutoff.setDate(cutoff.getDate() - (days - 1))
  const cutoffStr = toDateInput(cutoff)
  return sessions.filter((session) => session.date >= cutoffStr)
}

/* --------------------------- teaching-day streak ------------------------- */

export interface TeachingDayStreak {
  /** Consecutive scheduled teaching days with at least one logged session */
  current: number
  /** Longest run of logged teaching days on record */
  best: number
  /** True when at least one session is logged for today */
  loggedToday: boolean
  /** True when today appears on a school / learner schedule (or has a log) */
  todayIsTeachingDay: boolean
  /** Weekdays (0 = Sunday … 6 = Saturday) that count as teaching days */
  scheduledWeekdays: number[]
  /** Most recent date that has a logged session (YYYY-MM-DD) */
  lastLoggedDate: string | null
  /** Total distinct teaching days with a log entry */
  totalLoggedDays: number
  /** True when no schedules are configured and every calendar day is counted */
  usesDailyFallback: boolean
}

/** Weekdays (0–6) on which any school or learner has a scheduled class. */
export function scheduledTeachingWeekdays(schools: School[], students: Student[]): Set<number> {
  const days = new Set<number>()
  schools.forEach((school) => {
    parseSchedule(school.schedule).days.forEach((day) => days.add(day))
  })
  students.forEach((student) => {
    if (student.schedule && student.schedule.trim()) {
      parseSchedule(student.schedule).days.forEach((day) => days.add(day))
    }
  })
  return days
}

function shiftIsoDate(dateISO: string, deltaDays: number): string {
  const date = parseISODate(dateISO)
  date.setDate(date.getDate() + deltaDays)
  return toDateInput(date)
}

/**
 * Teaching-day streak: consecutive *scheduled teaching days* that have at
 * least one logged session. Off-days (days not on any schedule and without a
 * log) are skipped so rest days never break the streak. Today being unlogged
 * is treated as "still in progress" until the day ends.
 *
 * When no schedule is configured at all, every calendar day counts as a
 * teaching day so the streak still works as a simple daily streak.
 */
export function teachingDayStreak(
  sessions: SessionLog[],
  schools: School[],
  students: Student[],
  today: string = toDateInput(new Date()),
): TeachingDayStreak {
  const scheduledDays = scheduledTeachingWeekdays(schools, students)
  const usesDailyFallback = scheduledDays.size === 0
  const loggedDates = new Set<string>()
  sessions.forEach((session) => {
    if (!session.date || session.date > today) return
    loggedDates.add(session.date)
  })

  const sortedLogged = [...loggedDates].sort()
  const lastLoggedDate = sortedLogged[sortedLogged.length - 1] ?? null

  const isTeachingDay = (dateISO: string): boolean => {
    if (usesDailyFallback) return true
    if (loggedDates.has(dateISO)) return true
    return scheduledDays.has(weekdayFor(dateISO))
  }

  const MAX_DAYS = 3660

  // Current streak: walk backwards from today. An unlogged today is pending
  // (does not break the streak); any earlier unlogged teaching day breaks it.
  let current = 0
  let cursor = today
  for (let step = 0; step < MAX_DAYS; step += 1) {
    if (isTeachingDay(cursor)) {
      if (loggedDates.has(cursor)) {
        current += 1
      } else if (cursor !== today) {
        break
      }
    }
    cursor = shiftIsoDate(cursor, -1)
  }

  // Best streak: walk forward from the earliest logged day (bounded window).
  let best = 0
  if (sortedLogged.length > 0) {
    const earliest = sortedLogged[0]
    const totalSpan = Math.round(
      (parseISODate(today).getTime() - parseISODate(earliest).getTime()) / 86_400_000,
    )
    const cappedSpan = Math.min(MAX_DAYS, Math.max(0, totalSpan))
    const start =
      totalSpan > MAX_DAYS ? shiftIsoDate(today, -MAX_DAYS) : earliest
    let run = 0
    for (let index = 0; index <= cappedSpan; index += 1) {
      const dateISO = shiftIsoDate(start, index)
      if (!isTeachingDay(dateISO)) continue
      if (loggedDates.has(dateISO)) {
        run += 1
        if (run > best) best = run
      } else if (dateISO !== today) {
        run = 0
      }
    }
  }

  let totalLoggedDays = 0
  loggedDates.forEach((dateISO) => {
    if (isTeachingDay(dateISO)) totalLoggedDays += 1
  })

  return {
    current,
    best: Math.max(best, current),
    loggedToday: loggedDates.has(today),
    todayIsTeachingDay: isTeachingDay(today),
    scheduledWeekdays: [...scheduledDays].sort((a, b) => a - b),
    lastLoggedDate,
    totalLoggedDays,
    usesDailyFallback,
  }
}
