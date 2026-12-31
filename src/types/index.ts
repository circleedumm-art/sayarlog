/**
 * Unified granular CEFR scale (single selector — no separate sub-level).
 * Pre-A1 → C2, twelve steps.
 */
export const CEFR_LEVELS = [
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
export type CEFRLevel = (typeof CEFR_LEVELS)[number]

export const SKILLS = [
  'Listening',
  'Speaking',
  'Reading',
  'Writing',
  'Vocabulary',
  'Grammar',
] as const
export type Skill = (typeof SKILLS)[number]

export const THEME_IDS = [
  'crimson-cream',
  'inle-slate',
  'bagan-amber',
  'laphet-sage',
  'irrawaddy-dusk',
] as const
export type ThemeId = (typeof THEME_IDS)[number]

export const COLOR_MODES = ['light', 'dark', 'system'] as const
export type ColorMode = (typeof COLOR_MODES)[number]
/** Resolved appearance mode after evaluating `system`. */
export type ResolvedColorMode = 'light' | 'dark'

/** Legacy SayarLog palette ids mapped onto their SayarCheck-aligned successors. */
export const LEGACY_THEME_ID_MAP: Record<string, ThemeId> = {
  monochrome: 'inle-slate',
  matcha: 'laphet-sage',
  terracotta: 'bagan-amber',
  indigo: 'irrawaddy-dusk',
  rosewood: 'crimson-cream',
}

/** @deprecated Use `ColorMode`; kept as a compatibility alias. */
export type Theme = ColorMode
export type Density = 'comfortable' | 'compact'
export type MotionPreference = 'system' | 'on' | 'off'
/** Optional Burmese teacher honorific used softly in greetings and reports. */
export type TeacherHonorific = 'sayar' | 'sayarma'

/* ----------------------- festivals & custom diagnostics ------------------ */

export const FESTIVAL_IDS = [
  'christmas',
  'newyear',
  'valentine',
  'thadingyut',
  'thingyan',
  'teachersday',
] as const
export type FestivalId = (typeof FESTIVAL_IDS)[number]
/** Auto-detect by calendar date, off everywhere, or manually preview/override one festival. */
export type FestivalPreference = 'auto' | 'off' | FestivalId

/** A teacher-authored Tier 3 check that lives beside a Cambridge sub-skill. */
export interface CustomDiagnosticCheck {
  id: string
  /** Canonical Cambridge sub-skill id this check belongs to */
  subskillId: string
  skill: Skill
  labelEn: string
  /** Optional Burmese label shown in Burmese share/report views */
  labelMy?: string
  /** Defaults to communicative when omitted */
  cambridgeFocus?: 'communicative' | 'discourse' | 'pronunciation' | 'language-control'
  /** Disabled checks stay saved but are hidden from the active checklist */
  enabled: boolean
  /** Tombstone — kept in sync merges so a delete on one device cannot be resurrected */
  deleted?: boolean
  createdAt: string
  updatedAt?: string
}

/* ------------------------------- attendance ------------------------------ */

export const ATTENDANCE_STATUSES = ['present', 'late', 'excused', 'absent'] as const
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number]

/* ----------------------------- school tags ------------------------------- */

/**
 * A customizable school tag (replaces the old Class source). Records store the
 * stable tag id in `source`; the label and emoji are resolved from preferences
 * (with sensible defaults) so teachers can rename tags without touching data.
 */
export interface SchoolTag {
  id: string
  label: string
  emoji: string
  hint?: string
}

export const DEFAULT_SCHOOL_TAGS: readonly SchoolTag[] = [
  { id: 'private', label: 'Private', emoji: '🏠', hint: 'One-to-one or private tuition' },
  { id: 'school', label: 'School', emoji: '🏫', hint: 'School or university class' },
  { id: 'centre', label: 'Centre', emoji: '🎓', hint: 'Language centre or programme' },
  { id: 'club', label: 'Club', emoji: '🫂', hint: 'Community or conversation club' },
]

export const DEFAULT_SCHOOL_TAG = 'school'

/** School-tag id stored on learners, groups and sessions. */
export type ClassSource = string

/* --------------------------- traffic-light checks ------------------------ */

export const TRAFFIC_LIGHTS = ['red', 'yellow', 'green'] as const
export type TrafficLight = (typeof TRAFFIC_LIGHTS)[number]

/* ------------------- homework / assignments tracker --------------------- */

export const HOMEWORK_STATUSES = ['assigned', 'submitted', 'reviewed', 'overdue'] as const
export type HomeworkStatus = (typeof HOMEWORK_STATUSES)[number]

/** Bilingual teacher feedback captured on homework records. */
export interface BilingualFeedback {
  en: string
  my: string
}

export interface HomeworkRecord {
  id: string
  title: string
  /** YYYY-MM-DD */
  dueDate: string
  status: HomeworkStatus
  /** Optional score, grade or mark (e.g. "8/10", "A-") */
  scoreOrGrade?: string
  teacherFeedback?: BilingualFeedback
  linkedSkill?: Skill
  /** Pinned for a quick revisit in the next class */
  pinnedForNextClass?: boolean
  /** Session whose homework note created this tracking item */
  sourceSessionId?: string
  /** Session in which this item's previous-homework feedback was recorded */
  reviewedInSessionId?: string
  /** Tombstone flag used when a session-linked note is cleared */
  deleted?: boolean
  deletedAt?: string
  createdAt: string
  updatedAt?: string
}

/* ------------------------- SayarCheck integration ------------------------ */

/** Optional Connected Apps → SayarCheck settings, stored locally and synced with the profile. */
export interface SayarCheckConfig {
  enabled: boolean
  /**
   * Auto-synced through the shared signed-in Firebase/Google account.
   * Defaults to on when signed in; set to false to pause live syncing.
   */
  autoSync?: boolean
  /** Portal base URL, e.g. https://sayar-check.vercel.app */
  baseUrl: string
  /** Legacy SayarCheck sync key — kept only for backward compatibility. */
  syncKey: string
  /** ISO timestamp of the last score import */
  lastImportedAt?: string
}

/** One normalized SayarCheck test document read from the shared Firestore. */
export interface SayarCheckTest {
  id: string
  title: string
  mode: string
  /** draft | published | closed */
  status: string
  shareCode: string
  shareUrl: string
  description?: string
  createdAt?: string
  updatedAt?: string
}

export interface SayarCheckSkillStat {
  earned: number
  total: number
}

export type SayarCheckStatus = 'graded' | 'pending_review'

/** One normalized submission record from a SayarCheck export. */
export interface SayarCheckSubmission {
  examId: string
  shareCode: string
  shareUrl: string
  title: string
  mode: string
  studentRef: string | null
  studentName: string
  score: number
  totalPossibleScore: number
  percentage: number
  skillBreakdown: Record<string, SayarCheckSkillStat>
  status: SayarCheckStatus
  submittedAt: string
}

/** Shared assignment record linking a SayarLog learner to a SayarCheck test. */
export interface ExamAssignment {
  id: string
  ownerId: string
  studentId: string
  studentCode: string
  sessionId?: string
  testId: string
  shareCode: string
  title: string
  firstAttemptId: string | null
  score: number | null
  maxScore: number | null
  percentage: number | null
  status: 'pending' | 'submitted' | 'checked'
  createdAt: string
  updatedAt: string
}

/** Normalized full export payload (or a single submission wrapped as one result). */
export interface SayarCheckPayload {
  examId: string
  shareCode: string
  shareUrl: string
  title: string
  mode: string
  submissions: SayarCheckSubmission[]
}

/* -------------------- exam / quiz score tracker ------------------------- */

export interface ExamRecord {
  id: string
  name: string
  /** YYYY-MM-DD */
  date: string
  /** Assessed skill or scope label (e.g. "Speaking", "Unit 3 grammar") */
  skillOrScope: string
  /** Raw points scored (optional when percentage was entered directly) */
  score?: number
  /** Raw maximum points (optional when percentage was entered directly) */
  maxScore?: number
  /** Canonical 0–100 result used for trends & comparisons */
  percentage: number
  cefrTag: CEFRLevel
  feedback?: string
  errorNotes?: string
  /** Import source tag, e.g. `sayarcheck:${examId}` */
  source?: string
  /** Stable key (`sayarcheck:${examId}::${submittedAt}`) used to dedupe imports */
  sourceSubmissionKey?: string
  /** Per-skill earned/total breakdown when imported from SayarCheck */
  skillBreakdown?: Record<string, SayarCheckSkillStat>
  createdAt: string
  updatedAt?: string
}

/* -------------------- 30-sec rubric / confidence pulse ------------------ */

export type HesitationLevel = 'low' | 'medium' | 'high'

export interface ConfidencePulse {
  accuracy: TrafficLight
  hesitation: HesitationLevel
}

/* -------------------- pinned next-class sub-skills --------------------- */

export interface PinnedCheck {
  id: string
  skill: Skill
  label: string
  prompt: string
}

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
 * A teaching group / class that learners belong to. Legacy `groups` and
 * `schools` records in localStorage and Firestore normalize to this shape in
 * `src/lib/migrate.ts`. The user-facing UI calls these "Groups".
 */
export interface School {
  id: string
  name: string
  /** Free-form notes about the group / class */
  description: string
  level: CEFRLevel
  /** Human-readable meeting pattern, e.g. "Mon & Wed · 9:00 AM" */
  schedule: string
  /** IANA timezone or short label, e.g. "Asia/Yangon" */
  timezone?: string
  /** School tag id (defaults to `school`). */
  source: ClassSource
  /** Requested focus skills pre-selected when logging for this group. */
  focusSkills?: Skill[]
  /** Reusable mini-checklists a teacher can apply in one tap while logging. */
  subskillPresets?: SubSkillPreset[]
  /** Default exam cadence for learners in this group (sessions between exams, default 8). */
  examInterval?: number
  createdAt: string
  updatedAt?: string
}

/** One reusable group-level mini-checklist (e.g. "Pattern Drills"). */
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
  /** Readable unique learner ID shared with SayarCheck (e.g. SL-7KQ9MX). */
  studentCode?: string
  /** English / romanised display name */
  name: string
  /** Optional Burmese (Unicode) name */
  nameMy?: string
  /** Group the learner belongs to (legacy `groupId` is migrated to this). */
  schoolId: string
  /** Unified CEFR level code (e.g. B1.2). */
  level: CEFRLevel
  /** Target CEFR level code. */
  targetLevel: CEFRLevel
  /** School tag id (defaults to the group's / default tag). */
  source: ClassSource
  /** Optional learner age */
  age?: number
  /** Optional occupation / study context */
  occupation?: string
  /** Target or learning goal (free text) */
  learningGoal?: string
  /** Requested focus skills pre-selected when logging for this learner. */
  focusSkills?: Skill[]
  /** Optional personal schedule override, e.g. "Tue · 5:00 PM" */
  schedule?: string
  /** Timezone for the learner's schedule (defaults to the group's) */
  scheduleTimezone?: string
  /** Planned topic for the next lesson */
  nextLessonTopic?: string
  /** Preferred exam cadence for this learner (sessions between exams, default 8). */
  examInterval?: number
  /** YYYY-MM-DD milestone reset date — counts sessions after this date for exam cadence. */
  examMilestoneResetDate?: string
  /** Per-student homework / assignment tracker */
  homework?: HomeworkRecord[]
  /** Tombstones for deleted homework item IDs (newer than item updatedAt wins). */
  homeworkTombstones?: Record<string, string>
  /** Per-student exam / quiz score history */
  exams?: ExamRecord[]
  /** Tombstones for deleted exam item IDs. */
  examTombstones?: Record<string, string>
  /** YYYY-MM-DD */
  joinedAt: string
  notes?: string
  createdAt: string
  updatedAt?: string
}

/** Shared shape for records that carry a school tag (students & groups). */
export type StudentOrSchool = Student | School

/* -------------------- session teaching blocks & emotion ----------------- */

export interface SessionTopicBlock {
  id: string
  /** Block title, e.g. "Pronunciation — /ɪk/ sounds" */
  title: string
  /** Focus / aim of this block, e.g. "Short i + final k contrast" */
  focus: string
  /** Optional teacher notes / examples for this block */
  notes: string
  /** Optional skill tag for filtering suggested activities */
  skill?: Skill
  /** Optional CEFR tag for filtering suggested activities */
  cefr?: CEFRLevel
}

export const SESSION_EMOTIONS = [
  'energized',
  'steady',
  'focused',
  'stretched',
  'tired',
  'reset',
] as const
export type SessionEmotion = (typeof SESSION_EMOTIONS)[number]

export const HOMEWORK_OUTCOMES = ['completed', 'partial', 'missing'] as const
export type HomeworkOutcome = (typeof HOMEWORK_OUTCOMES)[number]

/** Previous-session homework graded/commented inside the logger. */
export interface PreviousHomeworkFeedback {
  /** Links to the student's HomeworkRecord when available */
  homeworkId?: string
  title: string
  outcome: HomeworkOutcome
  grade?: string
  comment?: string
}

/* ----------------------------- vocabulary bank --------------------------- */

export type VocabCategory = 'vocabulary' | 'collocation' | 'idiom' | 'phrasal verb'

/** One vocabulary item taught in a session (term + meaning + optional example/form/category). */
export interface SessionVocabItem {
  term: string
  meaning: string
  form?: string
  category?: VocabCategory
  example?: string
}

/**
 * Combined teacher vocabulary entry stored under `users/{uid}/vocabBank`.
 * `normalizedKey` is the dedupe key (trimmed, collapsed, lowercased term);
 * `studentIds` tracks which learners have been taught the item.
 */
export interface VocabEntry extends SessionVocabItem {
  id: string
  normalizedKey: string
  studentIds: string[]
  sessionIds?: string[]
  /** Tombstone — kept so deletions sync safely across devices */
  deleted?: boolean
  createdAt?: string
  updatedAt?: string
  ownerId?: string
}

export type VocabEntryInput = SessionVocabItem & {
  studentIds?: string[]
  sessionIds?: string[]
}

/** Optional playful one-tap teacher vibe stamp from post-class reflection. */
export type VibeStamp =
  | 'in-the-zone'
  | 'breakthrough'
  | 'gentle-reset'
  | 'high-energy'
  | 'deep-drill'

/** Optional post-class reflection stored per session and synced with Firestore. */
export interface SessionReflection {
  vibe?: VibeStamp
  /** Prompt 1 — biggest win of the lesson. */
  biggestWin?: string
  /** Prompt 2 — surprising moment. */
  surprisingMoment?: string
  /** Prompt 3 — hook to open the next class. */
  nextClassHook?: string
  updatedAt?: string
}

export interface SessionLog {
  id: string
  studentId: string
  /** Group the session was logged under (derived from the student when absent). */
  schoolId?: string
  /** YYYY-MM-DD (local calendar date) */
  date: string
  /** Primary skill (first of `skills`) — kept so legacy views still work */
  skill: Skill
  /** Every skill assessed in this single session entry */
  skills: Skill[]
  /** Short description of the micro-assessment task */
  task?: string
  /** Topic taught in this lesson (primary/first block title for legacy views) */
  lessonTopic?: string
  /** Unlimited repeatable teaching-topic blocks for this session */
  topicBlocks?: SessionTopicBlock[]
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
  /** Unified CEFR level code inherited from the learner / group. */
  level: CEFRLevel
  /** School tag id — inherited from the learner / group */
  source: ClassSource
  /** Checked + rated sub-skills across the selected skills of this session */
  subskillChecks: SubskillCheck[]
  /** Tier 2 sub-skill ids selected for this session (includes unrated selections) */
  selectedSubskills?: string[]
  /** Tier 3 diagnostic check ids flagged for reflection / carryover */
  flaggedDiagnosticIds?: string[]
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
  /** Homework tracker item kept in sync with `homeworkNote` */
  linkedHomeworkId?: string
  /** Optional PowerPoint / Google Slides link for this session */
  slidesLink?: string
  /** True when this session was an exam / assessment session */
  isExam?: boolean
  /** Optional exam title for exam sessions */
  examTitle?: string
  /** Exam score (when isExam is true) */
  examScore?: number
  /** Exam max score / out of (when isExam is true) */
  examMaxScore?: number
  /** Exam percentage 0–100 (when isExam is true) */
  examPercentage?: number
  /** Exam feedback (when isExam is true) */
  examFeedback?: string
  /** Exam error notes (when isExam is true) */
  examErrorNotes?: string
  /** Optional exam link (when isExam is true) */
  examLink?: string
  /** Import source tag, e.g. `sayarcheck:${examId}` */
  examSource?: string
  nextClassCue?: string
  /** L1 interference / error tags flagged by the teacher (internal by default) */
  flaggedErrors?: string[]
  /** Compact 30-second accuracy vs. hesitation pulse */
  confidencePulse?: ConfidencePulse
  /** Sub-skills pinned for a quick revisit in the next class */
  pinnedChecks?: PinnedCheck[]
  /** Lightweight post-class emotion stamp */
  emotion?: SessionEmotion
  /** Grade/comment on the learner's previous-session homework */
  previousHomeworkFeedback?: PreviousHomeworkFeedback[]
  /** Vocabulary taught in this session (also merged into the combined bank) */
  vocabulary?: SessionVocabItem[]
  /** Legacy post-class reflection deck (kept for older records) */
  reflection?: SessionReflection
  createdAt: string
  updatedAt?: string
}

export type NewStudentInput = Omit<Student, 'id' | 'createdAt'>
export type NewSessionInput = Omit<SessionLog, 'id' | 'createdAt'>
