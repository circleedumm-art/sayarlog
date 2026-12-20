export const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const
export type CEFRLevel = (typeof CEFR_LEVELS)[number]

/** Optional granular CEFR sub-level (also used for checklist band guidance). */
export const CEFR_SUB_LEVELS = [
  'Pre-A1',
  'A1.1',
  'A1.2',
  'A2.1',
  'A2.2',
  'B1.1',
  'B1.2',
  'B2.1',
  'B2.2',
  'C1.1',
  'C1.2',
  'C2',
] as const
export type CEFRSubLevel = (typeof CEFR_SUB_LEVELS)[number]

export const SKILLS = [
  'Listening',
  'Speaking',
  'Reading',
  'Writing',
  'Vocabulary',
  'Grammar',
] as const
export type Skill = (typeof SKILLS)[number]

export type Theme = 'light' | 'dark'
export type Density = 'comfortable' | 'compact'
export type MotionPreference = 'system' | 'on' | 'off'

/* ------------------------------- attendance ------------------------------ */

export const ATTENDANCE_STATUSES = ['present', 'late', 'excused', 'absent'] as const
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number]

/* ----------------------------- class origin ----------------------------- */

export const STANDARD_CLASS_SOURCES = ['SLM', 'Self Study MM', 'N2LS', 'Private'] as const
export const DEFAULT_CLASS_SOURCE = 'SLM' as const

/**
 * Where a learner / group / session comes from.
 * Known programme codes are offered as filter pills, while custom strings from
 * older or external records are preserved.
 */
export type ClassSource = 'SLM' | 'Self Study MM' | 'N2LS' | 'Private' | (string & {})

/* --------------------------- traffic-light checks ------------------------ */

export const TRAFFIC_LIGHTS = ['red', 'yellow', 'green'] as const
export type TrafficLight = (typeof TRAFFIC_LIGHTS)[number]

/** One checked (included + rated) sub-skill inside a single session entry. */
export interface SubskillCheck {
  /** Stable template id, CEFR suggestion id, or custom id */
  id: string
  skill: Skill
  label: string
  /** Short "Can the student…?" prompt shown on the checklist */
  prompt: string
  rating: TrafficLight
}

/* ------------------------------- records -------------------------------- */

/**
 * A teaching school / class that learners belong to. Previously called
 * "Group" — legacy `groups` records in localStorage and Firestore normalize to
 * this shape in `src/lib/migrate.ts`.
 */
export interface School {
  id: string
  name: string
  /** Free-form notes about the school / class */
  description: string
  level: CEFRLevel
  /** Human-readable meeting pattern, e.g. "Mon & Wed · 9:00 AM" */
  schedule: string
  /** IANA timezone or short label, e.g. "Asia/Yangon" */
  timezone?: string
  /** Default class origin for the school (new schools default to SLM). */
  source: ClassSource
  /** Requested focus skills pre-selected when logging for this school. */
  focusSkills?: Skill[]
  /** Reusable mini-checklists a teacher can apply in one tap while logging. */
  subskillPresets?: SubSkillPreset[]
  createdAt: string
}

/** One reusable school-level mini-checklist (e.g. "Pattern Drills"). */
export interface SubSkillPreset {
  id: string
  name: string
  /** Which skill checklist the preset items are added to */
  skill: Skill
  /** Short can-do lines shown and rated as sub-skills */
  items: string[]
  createdAt: string
}

/** @deprecated Legacy alias kept so older imports keep compiling. Use `School`. */
export type Group = School

export interface Student {
  id: string
  /** English / romanised display name */
  name: string
  /** Optional Burmese (Unicode) name */
  nameMy?: string
  /** School the learner belongs to (legacy `groupId` is migrated to this). */
  schoolId: string
  level: CEFRLevel
  /** Optional CEFR sub-level (e.g. B1.2) — overrideable per session. */
  subLevel?: CEFRSubLevel
  targetLevel: CEFRLevel
  /** Default class origin for this learner (pre-filled on each session). */
  source: ClassSource
  /** Requested focus skills pre-selected when logging for this learner. */
  focusSkills?: Skill[]
  /** Optional personal schedule override, e.g. "Tue · 5:00 PM" */
  schedule?: string
  /** Timezone for the learner's schedule (defaults to the school's) */
  scheduleTimezone?: string
  /** Planned topic for the next lesson */
  nextLessonTopic?: string
  /** YYYY-MM-DD */
  joinedAt: string
  notes?: string
  createdAt: string
}

/** Shared shape for records that carry a class origin (students & schools). */
export type StudentOrSchool = Student | School

export interface SessionLog {
  id: string
  studentId: string
  /** School the session was logged under (derived from the student when absent). */
  schoolId?: string
  /** YYYY-MM-DD (local calendar date) */
  date: string
  /** Primary skill (first of `skills`) — kept so legacy views still work */
  skill: Skill
  /** Every skill assessed in this single session entry */
  skills: Skill[]
  /** Short description of the micro-assessment task */
  task?: string
  /** Topic taught in this lesson */
  lessonTopic?: string
  /** Topic planned for the next lesson */
  nextLessonTopic?: string
  /** Attendance status for this session (legacy entries default to present) */
  attendance: AttendanceStatus
  /**
   * True for attendance-only records (e.g. absent / excused, or a class
   * register saved without a scored assessment). Excluded from score averages.
   */
  attendanceOnly?: boolean
  /** Legacy 0–100 score — derived from `overallPercentage` */
  score: number
  durationMin: number
  level: CEFRLevel
  /** Effective CEFR sub-level for this session, when specified */
  subLevel?: CEFRSubLevel
  /** Class origin — pre-filled from the student/group, editable per session */
  source: ClassSource
  /** Checked + rated sub-skills across the selected skills of this session */
  subskillChecks: SubskillCheck[]
  /** Rounded 0–100 percentage for each assessed skill only */
  skillPercentages: Partial<Record<Skill, number>>
  /** Average across checked sub-skills in selected skills (0–100) */
  overallPercentage: number
  /** Legacy derived per-skill ratings mirroring `skillPercentages` */
  ratings?: Partial<Record<Skill, number>>
  /** Optional free-form teacher notes — English or Burmese (Unicode) */
  notes?: string
  /** Quick per-skill notes captured inside the single-entry logger */
  skillNotes?: Partial<Record<Skill, string>>
  homeworkNote?: string
  nextClassCue?: string
  /** L1 interference / error tags flagged by the teacher */
  flaggedErrors?: string[]
  createdAt: string
}

export type NewStudentInput = Omit<Student, 'id' | 'createdAt'>
export type NewSessionInput = Omit<SessionLog, 'id' | 'createdAt'>
