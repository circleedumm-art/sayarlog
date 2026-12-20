import type { School, SessionLog, Student } from '../types'

/* ------------------------------ schedule parsing ------------------------------ */

const DAY_TOKENS: Record<string, number> = {
  sun: 0,
  sunday: 0,
  mon: 1,
  monday: 1,
  tue: 2,
  tues: 2,
  tuesday: 2,
  wed: 3,
  weds: 3,
  wednesday: 3,
  thu: 4,
  thur: 4,
  thurs: 4,
  thursday: 4,
  fri: 5,
  friday: 5,
  sat: 6,
  saturday: 6,
}

const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

export interface ParsedSchedule {
  /** Weekday indexes (0 = Sunday … 6 = Saturday) found in the text */
  days: number[]
  /** 24h minutes since midnight, when a time was parsed */
  minutes: number | null
  /** Display label such as "9:00 AM" */
  timeLabel: string | null
}

/** Parse free-form schedules like "Mon & Wed · 9:00 AM" or "Tue–Thu 16:30". */
export function parseSchedule(schedule?: string | null): ParsedSchedule {
  const text = (schedule ?? '').toLowerCase()
  const days = new Set<number>()

  // Expand ranges first ("mon–fri"), then pick up every remaining day token.
  const rangePattern =
    /\b(sun|mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat)[a-z]*\s*[-–—]\s*(sun|mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat)[a-z]*\b/g
  let rangeMatch: RegExpExecArray | null
  while ((rangeMatch = rangePattern.exec(text)) !== null) {
    const start = DAY_TOKENS[rangeMatch[1]]
    const end = DAY_TOKENS[rangeMatch[2]]
    if (start === undefined || end === undefined) continue
    let cursor = start
    // Guard against malformed loops; a week has at most 7 days.
    for (let step = 0; step < 7; step += 1) {
      days.add(cursor)
      if (cursor === end) break
      cursor = (cursor + 1) % 7
    }
  }

  for (const match of text.matchAll(/[a-z]+/g)) {
    const day = DAY_TOKENS[match[0]]
    if (day !== undefined) days.add(day)
  }

  let minutes: number | null = null
  let timeLabel: string | null = null
  const meridiemMatch = text.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/)
  if (meridiemMatch) {
    let hour = Number(meridiemMatch[1])
    const minute = Number(meridiemMatch[2] ?? '0')
    const meridiem = meridiemMatch[3]
    if (hour >= 1 && hour <= 12 && minute >= 0 && minute < 60) {
      if (meridiem === 'pm' && hour !== 12) hour += 12
      if (meridiem === 'am' && hour === 12) hour = 0
      minutes = hour * 60 + minute
      timeLabel = formatClock(hour, minute)
    }
  } else {
    const clockMatch = text.match(/\b(\d{1,2}):(\d{2})\b/)
    if (clockMatch) {
      const hour = Number(clockMatch[1])
      const minute = Number(clockMatch[2])
      if (hour >= 0 && hour < 24 && minute >= 0 && minute < 60) {
        minutes = hour * 60 + minute
        timeLabel = formatClock(hour, minute)
      }
    }
  }

  return {
    days: [...days].sort((a, b) => a - b),
    minutes,
    timeLabel,
  }
}

function formatClock(hour24: number, minute: number): string {
  const meridiem = hour24 >= 12 ? 'PM' : 'AM'
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12
  return `${hour12}:${String(minute).padStart(2, '0')} ${meridiem}`
}

/** Weekday index for a YYYY-MM-DD string (local calendar date). */
export function weekdayFor(dateISO: string): number {
  const [year, month, day] = dateISO.split('-').map(Number)
  return new Date(year, (month ?? 1) - 1, day ?? 1).getDay()
}

export function weekdayLabel(day: number): string {
  return DAY_SHORT[day] ?? ''
}

/** True when a free-form schedule mentions the given weekday. */
export function scheduleMeetsOn(schedule: string | null | undefined, weekday: number): boolean {
  return parseSchedule(schedule).days.includes(weekday)
}

/* ------------------------------ timezone labels ------------------------------ */

const TIMEZONE_LABELS: Record<string, string> = {
  'asia/yangon': 'MMT',
  'asia/rangoon': 'MMT',
  'asia/jakarta': 'WIB',
  'asia/pontianak': 'WIB',
  'asia/makassar': 'WITA',
  'asia/jayapura': 'WIT',
  'asia/bangkok': 'ICT',
  'asia/singapore': 'SGT',
  'asia/kuala_lumpur': 'MYT',
  'asia/tokyo': 'JST',
  'asia/seoul': 'KST',
  'asia/shanghai': 'CST',
  'asia/hong_kong': 'HKT',
  'asia/manila': 'PHT',
  'asia/kolkata': 'IST',
  'asia/dhaka': 'BST',
  'asia/dubai': 'GST',
  'europe/london': 'GMT',
  'europe/paris': 'CET',
  'europe/berlin': 'CET',
  'america/new_york': 'ET',
  'america/los_angeles': 'PT',
  'australia/sydney': 'AEST',
  'australia/melbourne': 'AEST',
  utc: 'UTC',
}

/** Short, friendly timezone label (Asia/Yangon → MMT, Asia/Jakarta → WIB). */
export function timezoneLabel(timezone?: string | null): string | null {
  if (!timezone) return null
  const trimmed = timezone.trim()
  if (!trimmed) return null
  const known = TIMEZONE_LABELS[trimmed.toLowerCase()]
  if (known) return known
  if (!trimmed.includes('/')) return trimmed
  const last = trimmed.split('/').pop() ?? trimmed
  return last.replace(/_/g, ' ')
}

/* ------------------------------- today's classes ------------------------------ */

export interface ClassEntry {
  id: string
  kind: 'school' | 'student'
  school?: School
  student?: Student
  /** Learners expected in this class */
  attendees: Student[]
  schedule: string
  timeLabel: string | null
  minutes: number | null
  timezone: string | null
  loggedCount: number
  total: number
  logged: boolean
  logHref: string
}

/**
 * Build the chronological class list for one calendar day from school
 * schedules and personal learner schedule overrides.
 */
export function classesForDate(
  dateISO: string,
  schools: School[],
  students: Student[],
  sessions: SessionLog[],
): ClassEntry[] {
  const weekday = weekdayFor(dateISO)
  const sessionsToday = sessions.filter((session) => session.date === dateISO)
  const loggedStudentIds = new Set(sessionsToday.map((session) => session.studentId))
  const personalScheduled = new Set(
    students
      .filter((student) => scheduleMeetsOn(student.schedule, weekday))
      .map((student) => student.id),
  )

  const entries: ClassEntry[] = []

  schools.forEach((school) => {
    const parsed = parseSchedule(school.schedule)
    if (!parsed.days.includes(weekday)) return
    const attendees = students.filter(
      (student) => student.schoolId === school.id && !personalScheduled.has(student.id),
    )
    if (attendees.length === 0) return
    const loggedCount = attendees.filter((student) => loggedStudentIds.has(student.id)).length
    entries.push({
      id: `school-${school.id}`,
      kind: 'school',
      school,
      attendees,
      schedule: school.schedule,
      timeLabel: parsed.timeLabel,
      minutes: parsed.minutes,
      timezone: timezoneLabel(school.timezone),
      loggedCount,
      total: attendees.length,
      logged: loggedCount >= attendees.length,
      logHref: `/log?school=${school.id}`,
    })
  })

  students.forEach((student) => {
    if (!personalScheduled.has(student.id)) return
    const school = schools.find((entry) => entry.id === student.schoolId)
    const parsed = parseSchedule(student.schedule)
    const logged = loggedStudentIds.has(student.id)
    entries.push({
      id: `student-${student.id}`,
      kind: 'student',
      school,
      student,
      attendees: [student],
      schedule: student.schedule ?? '',
      timeLabel: parsed.timeLabel,
      minutes: parsed.minutes,
      timezone: timezoneLabel(student.scheduleTimezone || school?.timezone),
      loggedCount: logged ? 1 : 0,
      total: 1,
      logged,
      logHref: `/log?student=${student.id}&duration=90`,
    })
  })

  return entries.sort((a, b) => {
    const aMinutes = a.minutes ?? Number.MAX_SAFE_INTEGER
    const bMinutes = b.minutes ?? Number.MAX_SAFE_INTEGER
    if (aMinutes !== bMinutes) return aMinutes - bMinutes
    return (a.school?.name ?? a.student?.name ?? '').localeCompare(
      b.school?.name ?? b.student?.name ?? '',
    )
  })
}
