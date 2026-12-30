import {
  ATTENDANCE_STATUSES,
  CEFR_LEVELS,
  DEFAULT_SCHOOL_TAG,
  HOMEWORK_OUTCOMES,
  HOMEWORK_STATUSES,
  SESSION_EMOTIONS,
  SKILLS,
  type AttendanceStatus,
  type BilingualFeedback,
  type CEFRLevel,
  type ClassSource,
  type ConfidencePulse,
  type ExamRecord,
  type HomeworkOutcome,
  type HomeworkRecord,
  type HomeworkStatus,
  type PinnedCheck,
  type PreviousHomeworkFeedback,
  type School,
  type SessionEmotion,
  type SessionLog,
  type SessionTopicBlock,
  type SessionVocabItem,
  type Skill,
  type Student,
  type SubskillCheck,
  type SubSkillPreset,
  type TrafficLight,
} from '../types'
import { nextLevel } from '../data/cefr'
import { normalizeClassSource, sessionSourceFallback } from '../data/sources'
import {
  buildSkillPercentages,
  calculateOverallPercentage,
} from '../data/subskillChecklists'
import { sortSessionsDesc } from './progress'
import { normalizeReflection } from './reflection'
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

/** Legacy broad levels map onto the first step of their granular band. */
const LEGACY_LEVEL_TO_GRANULAR: Record<string, CEFRLevel> = {
  'PRE-A1': 'Pre-A1',
  A1: 'A1.1',
  A2: 'A2.1',
  B1: 'B1.1',
  B2: 'B2.1',
  C1: 'C1.1',
  C2: 'C2',
}

/**
 * Accept granular codes (B1.2, Pre-A1…) and legacy broad codes (B1, A2…),
 * normalizing them to the unified 12-step scale.
 */
export function parseLevel(value: unknown): CEFRLevel | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  if (!trimmed) return undefined
  const upper = trimmed.toUpperCase()
  const exact = CEFR_LEVELS.find((code) => code.toUpperCase() === upper)
  if (exact) return exact
  return LEGACY_LEVEL_TO_GRANULAR[upper]
}

/** Combine a legacy broad `level` + granular `subLevel` into one unified code. */
export function resolveLevel(
  levelRaw: unknown,
  subLevelRaw?: unknown,
): CEFRLevel | undefined {
  const sub = parseLevel(subLevelRaw)
  if (sub) return sub
  return parseLevel(levelRaw)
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

/* --------------------------- homework & exams --------------------------- */

function normalizeFeedback(value: unknown): BilingualFeedback | undefined {
  if (typeof value === 'string' && value.trim()) {
    return { en: value.trim().slice(0, 800), my: '' }
  }
  if (!isRecord(value)) return undefined
  const en = asString(value.en)?.slice(0, 800) ?? ''
  const my = asString(value.my)?.slice(0, 800) ?? ''
  return en || my ? { en, my } : undefined
}

function parseHomework(value: unknown): HomeworkRecord[] | undefined {
  if (!Array.isArray(value)) return undefined
  const seen = new Set<string>()
  const items: HomeworkRecord[] = []
  value.forEach((raw, index) => {
    if (!isRecord(raw)) return
    const title = asString(raw.title) ?? asString(raw.name)
    if (!title) return
    const baseId =
      asString(raw.id) ??
      `homework-${index + 1}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32)}`
    let id = baseId
    let suffix = 2
    while (seen.has(id)) {
      id = `${baseId}-${suffix}`
      suffix += 1
    }
    seen.add(id)
    const rawStatus = typeof raw.status === 'string' ? raw.status.toLowerCase() : 'assigned'
    const status = (HOMEWORK_STATUSES as readonly string[]).includes(rawStatus)
      ? (rawStatus as HomeworkStatus)
      : 'assigned'
    const record: HomeworkRecord = {
      ...(raw as unknown as HomeworkRecord),
      id,
      title,
      dueDate: asString(raw.dueDate) ?? asString(raw.due) ?? toDateInput(new Date()),
      status,
      createdAt: asString(raw.createdAt) ?? new Date(0).toISOString(),
    }
    setOptionalString(record, 'scoreOrGrade', asString(raw.scoreOrGrade) ?? asString(raw.grade))
    if (isSkill(raw.linkedSkill)) record.linkedSkill = raw.linkedSkill
    else delete record.linkedSkill
    const feedback = normalizeFeedback(raw.teacherFeedback ?? raw.feedback)
    if (feedback) record.teacherFeedback = feedback
    else delete record.teacherFeedback
    if (raw.pinnedForNextClass === true) record.pinnedForNextClass = true
    else delete record.pinnedForNextClass
    setOptionalString(record, 'sourceSessionId', asString(raw.sourceSessionId))
    setOptionalString(record, 'reviewedInSessionId', asString(raw.reviewedInSessionId))
    if (raw.deleted === true) record.deleted = true
    else delete record.deleted
    setOptionalString(record, 'deletedAt', asString(raw.deletedAt))
    setOptionalString(record, 'updatedAt', asString(raw.updatedAt))
    items.push(record)
  })
  return items.length > 0 ? items : undefined
}

function parseExams(value: unknown): ExamRecord[] | undefined {
  if (!Array.isArray(value)) return undefined
  const seen = new Set<string>()
  const items: ExamRecord[] = []
  value.forEach((raw, index) => {
    if (!isRecord(raw)) return
    const name = asString(raw.name) ?? asString(raw.title)
    if (!name) return
    const baseId =
      asString(raw.id) ??
      `exam-${index + 1}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32)}`
    let id = baseId
    let suffix = 2
    while (seen.has(id)) {
      id = `${baseId}-${suffix}`
      suffix += 1
    }
    seen.add(id)
    const score = asNumber(raw.score)
    const maxScore = asNumber(raw.maxScore)
    const rawPercentage = asNumber(raw.percentage)
    const percentage =
      rawPercentage !== undefined
        ? clamp(Math.round(rawPercentage), 0, 100)
        : score !== undefined && maxScore !== undefined && maxScore > 0
          ? clamp(Math.round((score / maxScore) * 100), 0, 100)
          : score !== undefined
            ? clamp(Math.round(score), 0, 100)
            : 0
    const record: ExamRecord = {
      ...(raw as unknown as ExamRecord),
      id,
      name,
      date: asString(raw.date) ?? asString(raw.assessedAt) ?? toDateInput(new Date()),
      skillOrScope:
        asString(raw.skillOrScope) ??
        asString(raw.scope) ??
        asString(raw.skill) ??
        'General',
      percentage,
      cefrTag: parseLevel(raw.cefrTag ?? raw.cefr ?? raw.level) ?? 'A1.1',
      createdAt: asString(raw.createdAt) ?? new Date(0).toISOString(),
    }
    if (score !== undefined && Number.isFinite(score)) record.score = score
    else delete record.score
    if (maxScore !== undefined && maxScore > 0) record.maxScore = maxScore
    else delete record.maxScore
    setOptionalString(record, 'feedback', asString(raw.feedback))
    setOptionalString(
      record,
      'errorNotes',
      asString(raw.errorNotes) ?? asString(raw.errorNote) ?? asString(raw.errors),
    )
    setOptionalString(record, 'source', asString(raw.source))
    setOptionalString(
      record,
      'sourceSubmissionKey',
      asString(raw.sourceSubmissionKey),
    )
    setOptionalString(record, 'updatedAt', asString(raw.updatedAt))
    items.push(record)
  })
  return items.length > 0 ? items : undefined
}

function parseConfidencePulse(value: unknown): ConfidencePulse | undefined {
  if (!isRecord(value)) return undefined
  const accuracy = parseTrafficLight(value.accuracy)
  const hesitation =
    value.hesitation === 'low' || value.hesitation === 'medium' || value.hesitation === 'high'
      ? value.hesitation
      : undefined
  if (!accuracy || !hesitation) return undefined
  return { accuracy, hesitation }
}

function parsePinnedChecks(value: unknown): PinnedCheck[] | undefined {
  if (!Array.isArray(value)) return undefined
  const seen = new Set<string>()
  const items: PinnedCheck[] = []
  value.forEach((raw, index) => {
    if (!isRecord(raw)) return
    const rawSkill = raw.skill
    const label = asString(raw.label)
    if (!isSkill(rawSkill) || !label) return
    const skill: Skill = rawSkill
    const id = asString(raw.id) ?? `pinned-${index + 1}`
    const key = `${skill}|${id}|${label.toLowerCase()}`
    if (seen.has(key)) return
    seen.add(key)
    items.push({
      id,
      skill,
      label,
      prompt: asString(raw.prompt) ?? label,
    })
  })
  return items.length > 0 ? items : undefined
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

function inferLegacySchoolSource(raw: RawRecord): ClassSource | undefined {
  const haystack = `${asString(raw.name) ?? ''} ${asString(raw.description) ?? ''}`.toLowerCase()
  if (/(^|\b)(n2ls|community|club)(\b|$)/.test(haystack)) return 'club'
  if (/(^|\b)(centre|center|academy|study)\b/.test(haystack)) return 'centre'
  if (/(^|\b)(private|one-to-one|tutor|slm)\b/.test(haystack)) return 'private'
  return undefined
}

function parseTombstones(value: unknown): Record<string, string> | undefined {
  if (!isRecord(value)) return undefined
  const entries = Object.entries(value).filter(
    (entry): entry is [string, string] =>
      typeof entry[0] === 'string' && entry[0].length > 0 && typeof entry[1] === 'string' && entry[1].length > 0,
  )
  return entries.length > 0 ? Object.fromEntries(entries) : undefined
}


function parseExamInterval(value: unknown): number | undefined {
  const num = asNumber(value)
  if (num === undefined) return undefined
  const rounded = Math.round(num)
  if (!Number.isFinite(rounded)) return undefined
  return Math.min(50, Math.max(1, rounded))
}

function parseTopicBlocks(value: unknown): SessionTopicBlock[] | undefined {
  if (!Array.isArray(value)) return undefined
  const seen = new Set<string>()
  const blocks: SessionTopicBlock[] = []
  value.forEach((raw, index) => {
    if (!isRecord(raw)) return
    const title = asString(raw.title) ?? asString(raw.topic)
    const focus = asString(raw.focus) ?? asString(raw.aim) ?? ''
    const notes = typeof raw.notes === 'string' ? raw.notes.trim() : ''
    if (!title && !focus && !notes) return
    let id = asString(raw.id) ?? `block-${index + 1}`
    let suffix = 2
    while (seen.has(id)) {
      id = `${id}-${suffix}`
      suffix += 1
    }
    seen.add(id)
    const block: SessionTopicBlock = {
      id,
      title: title ?? '',
      focus,
      notes,
    }
    if (isSkill(raw.skill)) block.skill = raw.skill
    const cefr = parseLevel(raw.cefr)
    if (cefr) block.cefr = cefr
    blocks.push(block)
  })
  return blocks.length > 0 ? blocks : undefined
}

function parseSessionVocabulary(value: unknown): SessionVocabItem[] | undefined {
  if (!Array.isArray(value)) return undefined
  const items: SessionVocabItem[] = []
  const seen = new Set<string>()
  value.forEach((raw) => {
    if (!isRecord(raw)) return
    const term = (asString(raw.term) ?? asString(raw.word) ?? '').replace(/\s+/g, ' ').trim()
    if (!term) return
    const key = term.toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    const meaning = (asString(raw.meaning) ?? asString(raw.definition) ?? '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 600)
    const example = (asString(raw.example) ?? '').replace(/\s+/g, ' ').trim().slice(0, 600)
    items.push({
      term: term.slice(0, 240),
      meaning,
      ...(example ? { example } : {}),
    })
  })
  return items.length > 0 ? items : undefined
}

function parseEmotion(value: unknown): SessionEmotion | undefined {
  return typeof value === 'string' && (SESSION_EMOTIONS as readonly string[]).includes(value)
    ? (value as SessionEmotion)
    : undefined
}

function parsePreviousHomeworkFeedback(value: unknown): PreviousHomeworkFeedback[] | undefined {
  if (!Array.isArray(value)) return undefined
  const items: PreviousHomeworkFeedback[] = []
  value.forEach((raw) => {
    if (!isRecord(raw)) return
    const title = asString(raw.title) ?? asString(raw.name)
    if (!title) return
    const rawOutcome = typeof raw.outcome === 'string' ? raw.outcome.toLowerCase() : 'missing'
    const outcome = (HOMEWORK_OUTCOMES as readonly string[]).includes(rawOutcome)
      ? (rawOutcome as HomeworkOutcome)
      : 'missing'
    const entry: PreviousHomeworkFeedback = {
      title: title.slice(0, 200),
      outcome,
    }
    const homeworkId = asString(raw.homeworkId) ?? asString(raw.id)
    if (homeworkId) entry.homeworkId = homeworkId
    const grade = asString(raw.grade) ?? asString(raw.scoreOrGrade)
    if (grade) entry.grade = grade.slice(0, 60)
    const comment = asString(raw.comment) ?? asString(raw.feedback)
    if (comment) entry.comment = comment.slice(0, 800)
    items.push(entry)
  })
  return items.length > 0 ? items : undefined
}

function setOptionalString(target: object, key: string, value: string | undefined): void {
  const record = target as RawRecord
  if (value) record[key] = value
  else delete record[key]
}

/* -------------------------------- groups --------------------------------- */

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
    name: asString(raw.name) ?? 'Untitled group',
    description:
      typeof raw.description === 'string'
        ? raw.description
        : typeof raw.notes === 'string'
          ? raw.notes
          : '',
    level: parseLevel(raw.level) ?? 'A1.1',
    schedule: typeof raw.schedule === 'string' ? raw.schedule : '',
    source: normalizeClassSource(
      explicitSource(raw) ?? inferLegacySchoolSource(raw),
      DEFAULT_SCHOOL_TAG,
    ),
    createdAt: asString(raw.createdAt) ?? new Date(0).toISOString(),
  }
  // Normalized groups use `description`; drop the legacy `notes` alias only if
  // it was copied over and no separate description existed.
  if (typeof raw.description !== 'string' && 'notes' in raw) {
    delete (school as unknown as RawRecord).notes
  }
  setOptionalString(school, 'timezone', asString(raw.timezone))
  setOptionalString(school, 'updatedAt', asString(raw.updatedAt))
  if (focusSkills) school.focusSkills = focusSkills
  else delete school.focusSkills
  const presets = parsePresets(raw.subskillPresets)
  if (presets) school.subskillPresets = presets
  else delete school.subskillPresets
  const examInterval = parseExamInterval(raw.examInterval)
  if (examInterval) school.examInterval = examInterval
  else delete school.examInterval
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
  // Legacy records stored the group reference as `groupId`.
  const schoolId = asString(raw.schoolId) ?? asString(raw.groupId) ?? ''
  const school = schools.find((entry) => entry.id === schoolId)
  const level = resolveLevel(raw.level, raw.subLevel) ?? school?.level ?? 'A1.1'
  const targetLevel = parseLevel(raw.targetLevel) ?? nextLevel(level) ?? level
  const focusSkills = parseSkills(raw.focusSkills)
  const age = asNumber(raw.age)

  const student: Student = {
    ...(raw as unknown as Student),
    id: asString(raw.id) ?? `student-${index + 1}`,
    name: asString(raw.name) ?? 'Unnamed learner',
    schoolId,
    level,
    targetLevel,
    source: normalizeClassSource(
      explicitSource(raw) ?? school?.source,
      DEFAULT_SCHOOL_TAG,
    ),
    joinedAt: asString(raw.joinedAt) ?? toDateInput(new Date()),
    createdAt: asString(raw.createdAt) ?? new Date(0).toISOString(),
  }
  // Remove legacy keys from the normalized object (the raw stored copy is left
  // untouched; it is replaced on the next save).
  if ('groupId' in student) delete (student as unknown as RawRecord).groupId
  if ('subLevel' in student) delete (student as unknown as RawRecord).subLevel

  setOptionalString(student, 'nameMy', asString(raw.nameMy))
  setOptionalString(student, 'occupation', asString(raw.occupation))
  setOptionalString(
    student,
    'learningGoal',
    asString(raw.learningGoal) ?? asString(raw.goal) ?? asString(raw.target),
  )
  setOptionalString(student, 'schedule', asString(raw.schedule))
  setOptionalString(student, 'scheduleTimezone', asString(raw.scheduleTimezone))
  setOptionalString(student, 'nextLessonTopic', asString(raw.nextLessonTopic))
  setOptionalString(student, 'updatedAt', asString(raw.updatedAt))
  const examInterval = parseExamInterval(raw.examInterval)
  if (examInterval) student.examInterval = examInterval
  else delete student.examInterval
  const milestoneDate = asString(raw.examMilestoneResetDate)
  if (milestoneDate && /^\d{4}-\d{2}-\d{2}$/.test(milestoneDate)) {
    student.examMilestoneResetDate = milestoneDate
  } else {
    delete student.examMilestoneResetDate
  }
  setOptionalString(
    student,
    'notes',
    typeof raw.notes === 'string' && raw.notes.length > 0 ? raw.notes : undefined,
  )

  if (age !== undefined && age >= 1 && age <= 120) student.age = Math.round(age)
  else delete student.age
  if (focusSkills) student.focusSkills = focusSkills
  else delete student.focusSkills
  const homework = parseHomework(raw.homework)
  if (homework) student.homework = homework
  else delete student.homework
  const exams = parseExams(raw.exams)
  if (exams) student.exams = exams
  else delete student.exams
  const homeworkTombstones = parseTombstones(raw.homeworkTombstones)
  if (homeworkTombstones) student.homeworkTombstones = homeworkTombstones
  else delete student.homeworkTombstones
  const examTombstones = parseTombstones(raw.examTombstones)
  if (examTombstones) student.examTombstones = examTombstones
  else delete student.examTombstones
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

  const studentId = asString(raw.studentId) ?? ''
  const student = students.find((entry) => entry.id === studentId)
  const level = resolveLevel(raw.level, raw.subLevel) ?? student?.level ?? 'A1.1'
  const source = normalizeClassSource(
    explicitSource(raw) ?? sessionSourceFallback(studentId, students, schools),
    DEFAULT_SCHOOL_TAG,
  )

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

  if ('subLevel' in session) delete (session as unknown as RawRecord).subLevel

  setOptionalString(session, 'schoolId', asString(raw.schoolId) ?? student?.schoolId)
  setOptionalString(session, 'updatedAt', asString(raw.updatedAt))
  setOptionalString(session, 'task', asString(raw.task))
  setOptionalString(session, 'lessonTopic', asString(raw.lessonTopic))
  setOptionalString(session, 'nextLessonTopic', asString(raw.nextLessonTopic))
  setOptionalString(
    session,
    'notes',
    typeof raw.notes === 'string' && raw.notes.length > 0 ? raw.notes : undefined,
  )
  setOptionalString(
    session,
    'homeworkNote',
    typeof raw.homeworkNote === 'string' && raw.homeworkNote.length > 0
      ? raw.homeworkNote
      : undefined,
  )
  setOptionalString(session, 'linkedHomeworkId', asString(raw.linkedHomeworkId))
  if (raw.isExam === true) session.isExam = true
  else delete session.isExam
  setOptionalString(
    session,
    'examTitle',
    typeof raw.examTitle === 'string' && raw.examTitle.trim()
      ? raw.examTitle.trim().slice(0, 160)
      : undefined,
  )
  setOptionalString(session, 'examSource', asString(raw.examSource))
  const vocabulary = parseSessionVocabulary(raw.vocabulary)
  if (vocabulary) session.vocabulary = vocabulary
  else delete session.vocabulary
  setOptionalString(
    session,
    'nextClassCue',
    typeof raw.nextClassCue === 'string' && raw.nextClassCue.length > 0
      ? raw.nextClassCue
      : undefined,
  )
  const selectedSubskills = parseStringList(raw.selectedSubskills)
  if (selectedSubskills) session.selectedSubskills = selectedSubskills
  else delete session.selectedSubskills
  const flaggedDiagnosticIds = parseStringList(raw.flaggedDiagnosticIds)
  if (flaggedDiagnosticIds) session.flaggedDiagnosticIds = flaggedDiagnosticIds
  else delete session.flaggedDiagnosticIds
  const flaggedErrors = parseStringList(raw.flaggedErrors)
  if (flaggedErrors) session.flaggedErrors = flaggedErrors
  else delete session.flaggedErrors
  const confidencePulse = parseConfidencePulse(raw.confidencePulse)
  if (confidencePulse) session.confidencePulse = confidencePulse
  else delete session.confidencePulse
  const pinnedChecks = parsePinnedChecks(raw.pinnedChecks)
  if (pinnedChecks) session.pinnedChecks = pinnedChecks
  else delete session.pinnedChecks
  const topicBlocks = parseTopicBlocks(raw.topicBlocks)
  if (topicBlocks) session.topicBlocks = topicBlocks
  else delete session.topicBlocks
  const emotion = parseEmotion(raw.emotion)
  if (emotion) session.emotion = emotion
  else delete session.emotion
  const previousHomeworkFeedback = parsePreviousHomeworkFeedback(raw.previousHomeworkFeedback)
  if (previousHomeworkFeedback) session.previousHomeworkFeedback = previousHomeworkFeedback
  else delete session.previousHomeworkFeedback
  const reflection = normalizeReflection(raw.reflection)
  if (reflection) session.reflection = reflection
  else delete session.reflection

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
  /** Current collection name (Groups historically stored as Schools). */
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
 * - accepts legacy `groups` or `schools` collections and maps `groupId` → `schoolId`
 * - preserves unknown fields (no destructive rewrite)
 * - maps legacy broad levels + `subLevel` onto the unified 12-step CEFR scale
 * - maps legacy class sources (`SLM`, `N2LS`, …) onto customizable school-tag ids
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
