import {
  ATTENDANCE_STATUSES,
  CEFR_LEVELS,
  CEFR_SUB_LEVELS,
  DEFAULT_CLASS_SOURCE,
  SKILLS,
  type AttendanceStatus,
  type CEFRLevel,
  type CEFRSubLevel,
  type ClassSource,
  type School,
  type SessionLog,
  type Skill,
  type Student,
  type SubskillCheck,
  type SubSkillPreset,
  type TrafficLight,
} from '../types'
import { nextLevel } from '../data/cefr'
import { sessionSourceFallback } from '../data/sources'
import {
  buildSkillPercentages,
  calculateOverallPercentage,
} from '../data/subskillChecklists'
import { sortSessionsDesc } from './progress'
import { clamp, toDateInput } from './utils'

type RawRecord = Record<string, unknown>

function isRecord(value: unknown): value is RawRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

function asNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return undefined
}

function isSkill(value: unknown): value is Skill {
  return typeof value === 'string' && (SKILLS as readonly string[]).includes(value)
}

function parseSkills(value: unknown): Skill[] | undefined {
  if (!Array.isArray(value)) return undefined
  const unique = [...new Set(value.filter(isSkill))]
  return unique.length > 0 ? unique : undefined
}

function parseLevel(value: unknown): CEFRLevel | undefined {
  return typeof value === 'string' && (CEFR_LEVELS as readonly string[]).includes(value)
    ? (value as CEFRLevel)
    : undefined
}

function parseSubLevel(value: unknown): CEFRSubLevel | undefined {
  return typeof value === 'string' && (CEFR_SUB_LEVELS as readonly string[]).includes(value)
    ? (value as CEFRSubLevel)
    : undefined
}

function levelFromSubLevel(subLevel?: CEFRSubLevel): CEFRLevel | undefined {
  if (!subLevel) return undefined
  if (subLevel === 'Pre-A1') return 'A1'
  if (subLevel === 'C2') return 'C2'
  const prefix = subLevel.split('.')[0]
  return parseLevel(prefix)
}

function parseTrafficLight(value: unknown): TrafficLight | undefined {
  return value === 'red' || value === 'yellow' || value === 'green' ? value : undefined
}

function parseAttendance(value: unknown): AttendanceStatus | undefined {
  return typeof value === 'string' && (ATTENDANCE_STATUSES as readonly string[]).includes(value)
    ? (value as AttendanceStatus)
    : undefined
}

function parseStringList(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined
  const unique = [
    ...new Set(
      value
        .map((entry) => asString(entry))
        .filter((entry): entry is string => entry !== undefined),
    ),
  ]
  return unique.length > 0 ? unique : undefined
}

/** Normalize saved school presets without dropping valid custom entries. */
function parsePresets(value: unknown): SubSkillPreset[] | undefined {
  if (!Array.isArray(value)) return undefined
  const seen = new Set<string>()
  const presets: SubSkillPreset[] = []
  value.forEach((raw, index) => {
    if (!isRecord(raw)) return
    const name = asString(raw.name)
    const skill = isSkill(raw.skill) ? raw.skill : undefined
    const items =
      Array.isArray(raw.items)
        ? [
            ...new Set(
              raw.items
                .map((entry) => asString(entry))
                .filter((entry): entry is string => entry !== undefined),
            ),
          ]
        : []
    if (!name || !skill || items.length === 0) return
    const baseId =
      asString(raw.id) ?? `preset-${index + 1}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
    let id = baseId
    let suffix = 2
    while (seen.has(id)) {
      id = `${baseId}-${suffix}`
      suffix += 1
    }
    seen.add(id)
    presets.push({
      id,
      name,
      skill,
      items,
      createdAt: asString(raw.createdAt) ?? new Date(0).toISOString(),
    })
  })
  return presets.length > 0 ? presets : undefined
}

function parseSkillPercentages(value: unknown): Partial<Record<Skill, number>> {
  if (!isRecord(value)) return {}
  const result: Partial<Record<Skill, number>> = {}
  SKILLS.forEach((skill) => {
    const percentage = asNumber(value[skill])
    if (percentage !== undefined) result[skill] = clamp(Math.round(percentage), 0, 100)
  })
  return result
}

/** Read `source` while honouring `programme` / `classSource` aliases from older data. */
function explicitSource(raw: RawRecord): ClassSource | undefined {
  return asString(raw.source) ?? asString(raw.programme) ?? asString(raw.classSource)
}

function inferLegacySchoolSource(raw: RawRecord): ClassSource {
  const haystack = `${asString(raw.name) ?? ''} ${asString(raw.description) ?? ''}`.toLowerCase()
  if (/(^|\b)(n2ls|community)(\b|$)/.test(haystack)) return 'N2LS'
  return DEFAULT_CLASS_SOURCE
}

function setOptionalString(target: object, key: string, value: string | undefined): void {
  const record = target as RawRecord
  if (value) record[key] = value
  else delete record[key]
}

/* -------------------------------- schools -------------------------------- */

/**
 * Accept both new `schools` records and legacy `groups` records. Unknown
 * fields are preserved via the initial spread (non-destructive migration).
 */
export function normalizeSchool(raw: unknown, index = 0): School | null {
  if (!isRecord(raw)) return null
  const focusSkills = parseSkills(raw.focusSkills)
  const school: School = {
    ...(raw as unknown as School),
    id: asString(raw.id) ?? `school-${index + 1}`,
    name: asString(raw.name) ?? 'Untitled school',
    description:
      typeof raw.description === 'string'
        ? raw.description
        : typeof raw.notes === 'string'
          ? raw.notes
          : '',
    level: parseLevel(raw.level) ?? 'A1',
    schedule: typeof raw.schedule === 'string' ? raw.schedule : '',
    source: explicitSource(raw) ?? inferLegacySchoolSource(raw),
    createdAt: asString(raw.createdAt) ?? new Date(0).toISOString(),
  }
  // Normalized schools use `description`; drop the legacy `notes` alias only if
  // it was copied over and no separate description existed.
  if (typeof raw.description !== 'string' && 'notes' in raw) {
    delete (school as unknown as RawRecord).notes
  }
  setOptionalString(school, 'timezone', asString(raw.timezone))
  if (focusSkills) school.focusSkills = focusSkills
  else delete school.focusSkills
  const presets = parsePresets(raw.subskillPresets)
  if (presets) school.subskillPresets = presets
  else delete school.subskillPresets
  return school
}

export function normalizeSchools(rawSchools: unknown[]): School[] {
  return rawSchools
    .map((raw, index) => normalizeSchool(raw, index))
    .filter((school): school is School => school !== null)
}

/** @deprecated Legacy alias — prefer `normalizeSchool`. */
export const normalizeGroup = normalizeSchool
/** @deprecated Legacy alias — prefer `normalizeSchools`. */
export const normalizeGroups = normalizeSchools

/* -------------------------------- students ------------------------------- */

export function normalizeStudent(
  raw: unknown,
  schools: School[],
  index = 0,
): Student | null {
  if (!isRecord(raw)) return null
  // Legacy records stored the school reference as `groupId`.
  const schoolId = asString(raw.schoolId) ?? asString(raw.groupId) ?? ''
  const school = schools.find((entry) => entry.id === schoolId)
  const level = parseLevel(raw.level) ?? school?.level ?? 'A1'
  const targetLevel = parseLevel(raw.targetLevel) ?? nextLevel(level) ?? level
  const subLevel = parseSubLevel(raw.subLevel)
  const focusSkills = parseSkills(raw.focusSkills)

  const student: Student = {
    ...(raw as unknown as Student),
    id: asString(raw.id) ?? `student-${index + 1}`,
    name: asString(raw.name) ?? 'Unnamed learner',
    schoolId,
    level,
    targetLevel,
    source: explicitSource(raw) ?? school?.source ?? DEFAULT_CLASS_SOURCE,
    joinedAt: asString(raw.joinedAt) ?? toDateInput(new Date()),
    createdAt: asString(raw.createdAt) ?? new Date(0).toISOString(),
  }
  // Remove the legacy key from the normalized object (the raw stored copy is
  // left untouched; it is replaced on the next save).
  if ('groupId' in student) delete (student as unknown as RawRecord).groupId

  setOptionalString(student, 'nameMy', asString(raw.nameMy))
  setOptionalString(student, 'schedule', asString(raw.schedule))
  setOptionalString(student, 'scheduleTimezone', asString(raw.scheduleTimezone))
  setOptionalString(student, 'nextLessonTopic', asString(raw.nextLessonTopic))
  setOptionalString(student, 'notes', typeof raw.notes === 'string' && raw.notes.length > 0 ? raw.notes : undefined)

  if (subLevel) student.subLevel = subLevel
  else delete student.subLevel
  if (focusSkills) student.focusSkills = focusSkills
  else delete student.focusSkills
  return student
}

export function normalizeStudents(rawStudents: unknown[], schools: School[]): Student[] {
  return rawStudents
    .map((raw, index) => normalizeStudent(raw, schools, index))
    .filter((student): student is Student => student !== null)
}

/* -------------------------------- sessions ------------------------------- */

function normalizeCheck(raw: unknown, fallbackSkill?: Skill): SubskillCheck | null {
  if (!isRecord(raw)) return null
  if (raw.checked === false) return null
  const skill = isSkill(raw.skill) ? raw.skill : fallbackSkill
  const rating = parseTrafficLight(raw.rating)
  if (!skill || !rating) return null
  const prompt =
    asString(raw.prompt) ?? asString(raw.label) ?? asString(raw.name) ?? 'Can the student…?'
  const label =
    asString(raw.label) ??
    asString(raw.name) ??
    asString(raw.title) ??
    (prompt.length > 44 ? `${prompt.slice(0, 43).trimEnd()}…` : prompt)
  const id =
    asString(raw.id) ??
    `check-${skill.toLowerCase()}-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
  return { id, skill, label, prompt, rating }
}

export function normalizeSession(
  raw: unknown,
  students: Student[],
  schools: School[],
  index = 0,
): SessionLog | null {
  if (!isRecord(raw)) return null

  const parsedSkills = parseSkills(raw.skills)
  const rawSkill = isSkill(raw.skill) ? raw.skill : undefined
  const declaredSkill = rawSkill ?? parsedSkills?.[0]

  const checks = Array.isArray(raw.subskillChecks)
    ? raw.subskillChecks
        .map((entry) => normalizeCheck(entry, declaredSkill))
        .filter((entry): entry is SubskillCheck => entry !== null)
    : []

  const primarySkill: Skill = declaredSkill ?? checks[0]?.skill ?? 'Speaking'

  const attendance = parseAttendance(raw.attendance) ?? 'present'
  const attendanceOnly =
    raw.attendanceOnly === true ||
    ((attendance === 'absent' || attendance === 'excused') && checks.length === 0)

  const parsedRatings = parseSkillPercentages(raw.ratings)

  const skillSet = new Set<Skill>(parsedSkills ?? [])
  if (skillSet.size === 0) {
    skillSet.add(primarySkill)
    checks.forEach((check) => skillSet.add(check.skill))
    // Older records may carry a ratings map without a skills array.
    Object.keys(parsedRatings).forEach((key) => {
      if (isSkill(key)) skillSet.add(key)
    })
  }
  skillSet.add(primarySkill)
  const skills = SKILLS.filter((skill) => skillSet.has(skill))

  const providedPercentages = parseSkillPercentages(raw.skillPercentages)
  const derivedPercentages = buildSkillPercentages(checks)
  const hasProvided = Object.keys(providedPercentages).length > 0
  const hasDerived = Object.keys(derivedPercentages).length > 0
  const hasRatings = Object.keys(parsedRatings).length > 0
  const ratingValues = Object.values(parsedRatings)
  const ratingsAverage =
    ratingValues.length > 0
      ? Math.round(ratingValues.reduce((sum, value) => sum + value, 0) / ratingValues.length)
      : null

  const rawScore = asNumber(raw.score)
  const rawOverall = asNumber(raw.overallPercentage)
  const derivedOverall = checks.length > 0 ? calculateOverallPercentage(checks) : null
  const computedOverall = clamp(
    Math.round(rawOverall ?? derivedOverall ?? rawScore ?? ratingsAverage ?? 0),
    0,
    100,
  )
  const computedScore = clamp(Math.round(rawScore ?? computedOverall), 0, 100)

  // Attendance-only entries never carry scores so they cannot skew averages.
  const overallPercentage = attendanceOnly ? 0 : computedOverall
  const score = attendanceOnly ? 0 : computedScore

  // Legacy single-skill records had only `score`; mirror it as this skill's rating.
  const skillPercentages: Partial<Record<Skill, number>> = attendanceOnly
    ? {}
    : hasProvided
      ? providedPercentages
      : hasDerived
        ? derivedPercentages
        : hasRatings
          ? parsedRatings
          : { [primarySkill]: score }

  const ratings: Partial<Record<Skill, number>> = attendanceOnly
    ? {}
    : hasRatings
      ? parsedRatings
      : { ...skillPercentages }

  const subLevel = parseSubLevel(raw.subLevel)
  const studentId = asString(raw.studentId) ?? ''
  const student = students.find((entry) => entry.id === studentId)
  const level = parseLevel(raw.level) ?? levelFromSubLevel(subLevel) ?? student?.level ?? 'A1'
  const source =
    explicitSource(raw) ?? sessionSourceFallback(studentId, students, schools)

  const session: SessionLog = {
    ...(raw as unknown as SessionLog),
    id: asString(raw.id) ?? `session-${index + 1}`,
    studentId,
    date: asString(raw.date) ?? toDateInput(new Date()),
    skill: skills[0] ?? primarySkill,
    skills,
    score,
    durationMin: clamp(Math.round(asNumber(raw.durationMin) ?? 15), 1, 180),
    level,
    source,
    attendance,
    subskillChecks: checks,
    skillPercentages,
    overallPercentage,
    ratings,
    createdAt: asString(raw.createdAt) ?? new Date(0).toISOString(),
  }

  setOptionalString(session, 'schoolId', asString(raw.schoolId) ?? student?.schoolId)
  setOptionalString(session, 'task', asString(raw.task))
  setOptionalString(session, 'lessonTopic', asString(raw.lessonTopic))
  setOptionalString(session, 'nextLessonTopic', asString(raw.nextLessonTopic))
  setOptionalString(session, 'notes', typeof raw.notes === 'string' && raw.notes.length > 0 ? raw.notes : undefined)
  setOptionalString(
    session,
    'homeworkNote',
    typeof raw.homeworkNote === 'string' && raw.homeworkNote.length > 0 ? raw.homeworkNote : undefined,
  )
  setOptionalString(
    session,
    'nextClassCue',
    typeof raw.nextClassCue === 'string' && raw.nextClassCue.length > 0 ? raw.nextClassCue : undefined,
  )
  const flaggedErrors = parseStringList(raw.flaggedErrors)
  if (flaggedErrors) session.flaggedErrors = flaggedErrors
  else delete session.flaggedErrors

  // Quick per-skill notes captured in the single-entry logger.
  const rawSkillNotes = raw.skillNotes
  if (rawSkillNotes && typeof rawSkillNotes === 'object' && !Array.isArray(rawSkillNotes)) {
    const cleaned: Partial<Record<Skill, string>> = {}
    for (const skill of SKILLS) {
      const value = (rawSkillNotes as Record<string, unknown>)[skill]
      if (typeof value === 'string' && value.trim().length > 0) {
        cleaned[skill] = value.trim().slice(0, 400)
      }
    }
    if (Object.keys(cleaned).length > 0) session.skillNotes = cleaned
    else delete session.skillNotes
  } else {
    delete session.skillNotes
  }

  if (subLevel) session.subLevel = subLevel
  else delete session.subLevel
  if (attendanceOnly) session.attendanceOnly = true
  else delete session.attendanceOnly

  return session
}

export function normalizeSessions(
  rawSessions: unknown[],
  students: Student[],
  schools: School[],
): SessionLog[] {
  return rawSessions
    .map((raw, index) => normalizeSession(raw, students, schools, index))
    .filter((session): session is SessionLog => session !== null)
}

/* -------------------------------- dataset -------------------------------- */

export interface MigratableData {
  /** Legacy collection name — still read for older localStorage snapshots. */
  groups?: unknown[]
  /** New collection name (Schools replaced Groups). */
  schools?: unknown[]
  students: unknown[]
  sessions: unknown[]
}

export interface NormalizedData {
  schools: School[]
  students: Student[]
  sessions: SessionLog[]
}

/**
 * Safely upgrade stored / synced records in memory:
 * - accepts legacy `groups` or new `schools` collections and maps `groupId` → `schoolId`
 * - preserves unknown fields (no destructive rewrite)
 * - backfills `source` from legacy `programme` or the learner's school
 * - backfills legacy single-skill sessions with `skills`, `skillPercentages` and
 *   `overallPercentage` derived from `skill` + `score`
 * - defaults missing attendance to `present` and marks unscored attendance-only entries
 * - keeps existing notes, homework cues and error tags untouched
 */
export function migrateData(raw: MigratableData): NormalizedData {
  const rawSchools = Array.isArray(raw.schools)
    ? raw.schools
    : Array.isArray(raw.groups)
      ? raw.groups
      : []
  const schools = normalizeSchools(rawSchools)
  const students = normalizeStudents(raw.students, schools)
  const sessions = sortSessionsDesc(normalizeSessions(raw.sessions, students, schools))
  return { schools, students, sessions }
}
