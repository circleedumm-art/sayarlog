import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  CalendarDays,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Flag,
  GraduationCap,
  History as HistoryIcon,
  Languages,
  Lightbulb,
  ListChecks,
  LoaderCircle,
  NotebookPen,
  Pin,
  Plus,
  RotateCcw,
  School as SchoolIcon,
  Sparkles,
  Trash2,
  Undo2,
  Users,
  X,
} from 'lucide-react'
import {
  BAND_CLASS,
  LEVEL_INFO,
  SKILLS,
  SKILL_META,
  getScoreBand,
  nextLevel,
} from '../data/cefr'
import {
  ATTENDANCE_STATUSES,
  SESSION_EMOTIONS,
  type AttendanceStatus,
  type CEFRLevel,
  type ClassSource,
  type ExamAssignment,
  type HomeworkOutcome,
  type HomeworkRecord,
  type PinnedCheck,
  type PreviousHomeworkFeedback,
  type SayarCheckPayload,
  type SayarCheckSubmission,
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
import {
  FLAG_ERROR_GROUPS,
  LESSON_REFLECTION_TEMPLATES,
  bandForLevel,
  buildSkillPercentages,
  calculateOverallPercentage,
  checksNeedingImprovement,
  collectSelectedSubskillIds,
  collectSubskillChecks,
  countTrafficLights,
  createAllSkillDrafts,
  createPresetDraftItem,
  createSubskillDraft,
  normalizeDraftToAssessment,
  refreshDraftGuidance,
  SKILL_TEACHING_GUIDES,
  type SubskillDraftItem,
} from '../data/subskillChecklists'
import {
  ASSESSMENT_SUBSKILLS,
  canonicalizeSubskillCheck,
  getDiagnosticCheck,
  type CambridgeFocus,
} from '../lib/assessmentChecklist'
import { DEFAULT_FOCUS_SKILLS, effectiveStudentSource, resolveSchoolTag, sourceHint } from '../data/sources'
import { skillStyle } from '../data/skills'
import { mergeCueBank, readCueBank, rememberCue } from '../lib/cueBank'
import {
  clearEditSessionDraft,
  clearStudentSessionDraft,
  hasSessionDraftContent,
  readEditSessionDraft,
  readStudentSessionDraft,
  writeEditSessionDraft,
  writeStudentSessionDraft,
  type LogReflectionMode,
  type StudentSessionDraftInput,
} from '../lib/sessionDraft'
import { buildNextClassCue, buildSessionRecap, greenWinChecks } from '../lib/cues'
import {
  effectiveHomeworkStatus,
  nextHomeworkStatus,
  pendingHomework,
} from '../lib/homework'
import { suggestNextTopic } from '../lib/nextTopicSuggestion'
import {
  FEATURE_COPY,
  RECAP_LABELS,
  REPORT_COPY,
  SHARE_LANG_LABELS,
  subskillLabel,
  type ShareLang,
} from '../lib/i18n'
import { MY_COPY } from '../lib/copy/my'
import { usePreferences } from '../lib/preferences'
import { useSayarCheckLive } from '../lib/sayarcheckSync'
import { useData } from '../lib/store'
import {
  sessionOverallPercentage,
  skillsForSession,
  sortSessionsDesc,
} from '../lib/progress'
import { normalizeSafeUrl } from '../lib/safeUrl'
import { nextIsoTimestamp } from '../lib/syncMerge'
import {
  buildStudentExamLink,
  formatSkillBreakdownSummary,
  isSayarCheckEnabled,
  sayarCheckSourceTag,
} from '../services/sayarcheckBridge'
import {
  createExamAssignment,
  unlinkExamAssignment,
} from '../services/examAssignments'
import { SayarCheckImportDialog } from '../components/SayarCheckImportDialog'
import {
  SayarCheckExamLinkCard,
  type ExamLinkAttemptResult,
} from '../components/SayarCheckExamLinkCard'
import {
  buildEditExamUrl,
  buildExamCheckUrl,
  buildExamShareUrl,
  buildNewExamUrl,
  buildSayarLogReturnUrl,
  extractShareCodeOrTestId,
  findExamAssignment,
  matchExamTest,
  type SayarCheckLinkContext,
} from '../lib/examAssignments'
import {
  generateStudentCode,
  normalizeStudentCode,
} from '../lib/studentCode'
import {
  classNames,
  formatDate,
  formatRelativeDate,
  newId,
  todayInputValue,
} from '../lib/utils'
import { AttendancePill, AttendanceSelector, ATTENDANCE_META } from '../components/Attendance'
import { Avatar } from '../components/Avatar'
import { ConfidencePulse, type ConfidencePulseDraft } from '../components/ConfidencePulse'
import { EmptyState } from '../components/EmptyState'
import { Field } from '../components/Field'
import { LevelBadge } from '../components/LevelBadge'
import { PageHeader } from '../components/PageHeader'
import { PageLoader } from '../components/PageLoader'
import { PostClassReflectionDeck } from '../components/PostClassReflectionDeck'
import { PreviousHomeworkFeedbackSection } from '../components/PreviousHomeworkFeedbackSection'
import { SegmentedControl } from '../components/SegmentedControl'
import {
  SkillChecklistSection,
  type ReflectionInsertionMeta,
} from '../components/SkillChecklistSection'
import { SkillIcon } from '../components/SkillIcon'
import { SkillPill } from '../components/SkillPill'
import { SourceBadge } from '../components/SourceBadge'
import { SwipeRow } from '../components/SwipeRow'
import { TopicBlocksEditor } from '../components/TopicBlocksEditor'
import { VocabularyComposer } from '../components/VocabularyComposer'
import { HistoryPanel } from './History'
import {
  TrafficLightControl,
  TrafficLightCounts,
  TrafficLightLegend,
  TrafficLightPill,
} from '../components/TrafficLight'

interface FormErrors {
  student?: string
  school?: string
  classStudents?: string
  date?: string
  duration?: string
  skills?: string
  checks?: string
}

type DraftBySkill = Record<Skill, SubskillDraftItem[]>
type LogMode = 'individual' | 'class'

const CLASS_ATTENDANCE_DEFAULT: Record<string, AttendanceStatus> = {}

const REFLECTION_MODES: ReadonlyArray<{
  id: LogReflectionMode
  label: string
  hint: string
  placeholder: string
}> = [
  {
    id: 'quick',
    label: 'Quick recap',
    hint: 'A short in-class summary of what clicked and what to revisit.',
    placeholder: 'What went well? Which sub-skill moved to green?',
  },
  {
    id: 'private',
    label: 'Private teacher note',
    hint: 'Your own memo — prompting needed, L1 patterns and next steps. Internal only.',
    placeholder: 'Private note — where did the learner need the most support?',
  },
  {
    id: 'telegram',
    label: 'Telegram note',
    hint: 'A concise, parent-friendly note ready to paste into Telegram.',
    placeholder: 'Short update for home — wins, homework and next focus.',
  },
]

/** Which reflection starters to show for each note-taking mode. */
const REFLECTION_TEMPLATE_INDICES: Record<LogReflectionMode, readonly number[]> = {
  quick: [0, 3, 5, 6, 7],
  private: [1, 4, 5],
  telegram: [2, 0, 3],
}

const CATCH_CHIPS: readonly string[] = [
  'Brave speaking',
  'Helped a classmate',
  'Used a new word',
  'Self-corrected',
  'Asked a great question',
  'Clear pronunciation',
  'Focused listening',
  'Neat handwriting',
]

const CATCH_PREFIX = 'Catch of the class'

function legacyTopicBlock(session: SessionLog): SessionTopicBlock[] {
  const title = session.lessonTopic?.trim()
  if (!title) return []
  return [
    {
      id: `legacy-topic-${session.id}`,
      title,
      focus: '',
      notes: '',
    },
  ]
}

/** Rebuild checklist drafts from a saved session so every rating is editable. */
function draftsFromSession(session: SessionLog, band: ReturnType<typeof bandForLevel>): DraftBySkill {
  const base = createAllSkillDrafts(band)
  const checksBySkill = new Map<Skill, SubskillCheck[]>()
  ;(session.subskillChecks ?? []).forEach((check) => {
    const list = checksBySkill.get(check.skill) ?? []
    list.push(check)
    checksBySkill.set(check.skill, list)
  })
  return SKILLS.reduce((acc, skill) => {
    const baseItems = base[skill]
    const checks = checksBySkill.get(skill) ?? []
    if (checks.length === 0) {
      acc[skill] = baseItems
      return acc
    }
    const items: SubskillDraftItem[] = baseItems.map((item) => {
      const match = checks.find(
        (check) =>
          check.id === item.id ||
          check.label.trim().toLowerCase() === item.label.trim().toLowerCase(),
      )
      return match
        ? {
            ...item,
            checked: true,
            rating: match.rating,
            label: match.label || item.label,
            prompt: match.prompt || item.prompt,
          }
        : item
    })
    checks.forEach((check) => {
      const exists = items.some(
        (item) =>
          item.id === check.id ||
          item.label.trim().toLowerCase() === check.label.trim().toLowerCase(),
      )
      if (exists) return
      items.push({
        id: check.id,
        label: check.label,
        prompt: check.prompt,
        guidance: 'Restored from this saved session.',
        checked: true,
        rating: check.rating,
        origin: 'custom',
      })
    })
    acc[skill] = items
    return acc
  }, {} as DraftBySkill)
}

function defaultHomeworkOutcome(record: HomeworkRecord): HomeworkOutcome {
  if (record.status === 'reviewed') return 'completed'
  if (record.status === 'submitted') return 'partial'
  return 'missing'
}

/** Build initial previous-homework grading rows for a learner. */
function deriveHomeworkFeedbackRows(student: Student | undefined): PreviousHomeworkFeedback[] {
  if (!student) return []
  const records = [...(student.homework ?? [])]
    .filter((record) => record.deleted !== true)
    .sort((a, b) => {
    const due = b.dueDate.localeCompare(a.dueDate)
    return due !== 0 ? due : b.createdAt.localeCompare(a.createdAt)
  })
  const unreviewed = records.filter((record) => record.status !== 'reviewed')
  const chosen = (unreviewed.length > 0 ? unreviewed : records).slice(0, 5)
  return chosen.map((record) => ({
    homeworkId: record.id,
    title: record.title,
    outcome: defaultHomeworkOutcome(record),
    ...(record.scoreOrGrade ? { grade: record.scoreOrGrade } : {}),
    ...(record.teacherFeedback?.en ? { comment: record.teacherFeedback.en } : {}),
  }))
}

function buildEditSource(session: SessionLog, student: Student | undefined): StudentSessionDraftInput {
  const band = bandForLevel(session.level)
  const selectedSkills = SKILLS.filter((skill) => skillsForSession(session).includes(skill))
  const flagged = session.flaggedDiagnosticIds ?? []
  return {
    date: session.date,
    duration: String(session.durationMin),
    attendance: session.attendance,
    source: session.source,
    selectedSkills,
    selectedSubskills: session.selectedSubskills ?? [],
    drafts: draftsFromSession(session, band),
    flaggedDiagnosticIds: flagged,
    checkedDiagnosticIds: flagged,
    lessonTopic: session.lessonTopic ?? '',
    nextLessonTopic: session.nextLessonTopic ?? '',
    task: session.task ?? '',
    notes: session.notes ?? '',
    skillNotes: session.skillNotes ?? {},
    homeworkNote: session.homeworkNote ?? '',
    ...(session.linkedHomeworkId ? { linkedHomeworkId: session.linkedHomeworkId } : {}),
    ...(session.isExam ? { isExam: true } : {}),
    ...(session.examTitle ? { examTitle: session.examTitle } : {}),
    nextClassCue: session.nextClassCue ?? '',
    flaggedErrors: session.flaggedErrors ?? [],
    reflectionMode: 'quick',
    ...(session.confidencePulse ? { confidencePulse: session.confidencePulse } : {}),
    ...(session.pinnedChecks && session.pinnedChecks.length > 0
      ? { pinnedChecks: session.pinnedChecks }
      : {}),
    ...(session.topicBlocks && session.topicBlocks.length > 0
      ? { topicBlocks: session.topicBlocks }
      : { topicBlocks: legacyTopicBlock(session) }),
    ...(session.emotion ? { emotion: session.emotion } : {}),
    previousHomeworkFeedback:
      session.previousHomeworkFeedback ?? deriveHomeworkFeedbackRows(student),
    ...(session.vocabulary && session.vocabulary.length > 0
      ? { vocabulary: session.vocabulary }
      : {}),
  }
}

function cleanTopicBlocks(blocks: SessionTopicBlock[]): SessionTopicBlock[] {
  return blocks
    .map((block) => ({
      id: block.id,
      title: block.title.trim(),
      focus: block.focus.trim(),
      notes: block.notes.trim(),
      ...(block.skill ? { skill: block.skill } : {}),
      ...(block.cefr ? { cefr: block.cefr } : {}),
    }))
    .filter((block) => block.title || block.focus || block.notes)
}

function cleanVocabulary(items: SessionVocabItem[]): SessionVocabItem[] {
  const seen = new Set<string>()
  const cleaned: SessionVocabItem[] = []
  items.forEach((item) => {
    const term = item.term.replace(/\s+/g, ' ').trim().slice(0, 240)
    if (!term) return
    const key = term.toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    const meaning = item.meaning.replace(/\s+/g, ' ').trim().slice(0, 600)
    const example = item.example?.replace(/\s+/g, ' ').trim().slice(0, 600)
    cleaned.push({ term, meaning, ...(example ? { example } : {}) })
  })
  return cleaned
}

function cleanHomeworkFeedback(rows: PreviousHomeworkFeedback[]): PreviousHomeworkFeedback[] {
  return rows
    .map((row) => ({
      ...(row.homeworkId ? { homeworkId: row.homeworkId } : {}),
      title: row.title.trim(),
      outcome: row.outcome,
      ...(row.grade?.trim() ? { grade: row.grade.trim() } : {}),
      ...(row.comment?.trim() ? { comment: row.comment.trim() } : {}),
    }))
    .filter((row) => row.title.length > 0)
}

/**
 * Map prior-homework grading rows onto the learner's homework tracker.
 * Returns null when nothing changed so callers can skip the write.
 */
function syncHomeworkFeedbackRows(
  student: Student,
  rows: PreviousHomeworkFeedback[],
  sessionId?: string,
): HomeworkRecord[] | null {
  const linkedRows = rows.filter((row) => row.homeworkId)
  if (linkedRows.length === 0 || (student.homework?.length ?? 0) === 0) return null
  const now = new Date().toISOString()
  let changed = false
  const nextHomework: HomeworkRecord[] = (student.homework ?? [])
    .filter((record) => record.deleted !== true)
    .map((record) => {
      const row: PreviousHomeworkFeedback | undefined = linkedRows.find(
        (entry) => entry.homeworkId === record.id,
      )
      if (!row) return record
      const status: HomeworkRecord['status'] =
        row.outcome === 'completed'
          ? 'reviewed'
          : row.outcome === 'partial'
            ? 'submitted'
            : 'overdue'
      const nextFeedback = row.comment
        ? { en: row.comment, my: record.teacherFeedback?.my ?? '' }
        : record.teacherFeedback
      const nextGrade = row.grade ?? record.scoreOrGrade
      const nextReviewedIn = sessionId ?? record.reviewedInSessionId
      if (
        record.status === status &&
        record.scoreOrGrade === nextGrade &&
        (record.teacherFeedback?.en ?? '') === (nextFeedback?.en ?? '') &&
        record.reviewedInSessionId === nextReviewedIn
      ) {
        return record
      }
      changed = true
      return {
        ...record,
        status,
        ...(nextGrade ? { scoreOrGrade: nextGrade } : {}),
        ...(nextFeedback && (nextFeedback.en || nextFeedback.my)
          ? { teacherFeedback: nextFeedback }
          : {}),
        ...(nextReviewedIn ? { reviewedInSessionId: nextReviewedIn } : {}),
        updatedAt: nextIsoTimestamp(record.updatedAt ?? record.createdAt ?? now),
      }
    })
  return changed ? nextHomework : null
}

interface LinkedHomeworkResult {
  homework: HomeworkRecord[]
  tombstones?: Record<string, string>
  linkedHomeworkId?: string
  changed: boolean
}

/**
 * Reconcile the session's homework note with a single linked HomeworkRecord.
 * Clearing the note tombstones only that linked item; manual items are untouched.
 */
function reconcileLinkedHomework(
  currentHomework: HomeworkRecord[],
  options: {
    sessionId: string
    linkedHomeworkId?: string
    homeworkNote: string
    sessionDate: string
    skill?: Skill
  },
): LinkedHomeworkResult {
  const now = new Date().toISOString()
  const note = options.homeworkNote.trim()
  const active = currentHomework.filter((record) => record.deleted !== true)
  const linkedIndex = active.findIndex(
    (record) =>
      (options.linkedHomeworkId && record.id === options.linkedHomeworkId) ||
      record.sourceSessionId === options.sessionId,
  )
  const existing = linkedIndex >= 0 ? active[linkedIndex] : undefined

  if (!note) {
    if (!existing) {
      return { homework: active, changed: false }
    }
    const stamp = nextIsoTimestamp(existing.updatedAt ?? existing.createdAt ?? now)
    const tombstoned: HomeworkRecord = {
      ...existing,
      deleted: true,
      deletedAt: stamp,
      updatedAt: stamp,
    }
    return {
      homework: [
        ...active.filter((record) => record.id !== existing.id),
        tombstoned,
      ],
      tombstones: { [existing.id]: stamp },
      linkedHomeworkId: undefined,
      changed: true,
    }
  }

  if (existing) {
    const nextHomework = active.map((record) =>
      record.id === existing.id
        ? {
            ...record,
            title: note,
            sourceSessionId: options.sessionId,
            ...(options.skill ? { linkedSkill: options.skill } : {}),
            updatedAt:
              record.title === note && record.sourceSessionId === options.sessionId
                ? record.updatedAt
                : nextIsoTimestamp(record.updatedAt ?? record.createdAt ?? now),
          }
        : record,
    )
    const changed =
      existing.title !== note ||
      existing.sourceSessionId !== options.sessionId ||
      (options.skill ? existing.linkedSkill !== options.skill : false)
    return {
      homework: changed ? nextHomework : active,
      linkedHomeworkId: existing.id,
      changed,
    }
  }

  const baseId = options.linkedHomeworkId || `hw-${options.sessionId}`
  let id = baseId
  let suffix = 2
  while (active.some((record) => record.id === id)) {
    id = `${baseId}-${suffix}`
    suffix += 1
  }
  const record: HomeworkRecord = {
    id,
    title: note,
    dueDate: options.sessionDate,
    status: 'assigned',
    sourceSessionId: options.sessionId,
    ...(options.skill ? { linkedSkill: options.skill } : {}),
    createdAt: now,
    updatedAt: now,
  }
  return {
    homework: [...active, record],
    linkedHomeworkId: id,
    changed: true,
  }
}

function mergeSessionPatch(
  session: SessionLog,
  patch: Partial<Omit<SessionLog, 'id'>>,
): SessionLog {
  const next: Record<string, unknown> = { ...session, ...patch }
  Object.keys(patch).forEach((key) => {
    if (next[key] === undefined) delete next[key]
  })
  return next as unknown as SessionLog
}

export function LogSessionPage() {
  const {
    students,
    schools,
    sessions,
    status,
    addSession,
    updateSession,
    updateStudent,
    saveSessionVocabulary,
    customDiagnostics,
    addCustomDiagnostic,
    updateCustomDiagnostic,
    deleteCustomDiagnostic,
  } = useData()
  const { chime, motionEnabled, schoolTags, sayarCheck } = usePreferences()
  const {
    signedIn: sayarCheckSignedIn,
    tests: sayarCheckTests,
    testsReady: sayarCheckTestsReady,
    assignments: examAssignments,
    assignmentsReady: examAssignmentsReady,
    assignmentsError: examAssignmentsError,
  } = useSayarCheckLive()
  const sayarCheckEnabled =
    isSayarCheckEnabled(sayarCheck) ||
    (sayarCheckSignedIn && sayarCheck.autoSync !== false)
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const studentParam = searchParams.get('student') ?? ''
  const schoolParam = searchParams.get('school') ?? ''
  const durationParam = searchParams.get('duration') ?? ''
  const editSessionId = searchParams.get('edit') ?? ''
  const isEditing = Boolean(editSessionId)
  const editingSession = useMemo(
    () => (editSessionId ? (sessions.find((session) => session.id === editSessionId) ?? null) : null),
    [sessions, editSessionId],
  )
  const initialDuration = (() => {
    const parsed = Number(durationParam)
    return Number.isFinite(parsed) && parsed >= 1 && parsed <= 180 ? String(Math.round(parsed)) : '90'
  })()

  const [mode, setMode] = useState<LogMode>('individual')
  const [studentId, setStudentId] = useState(studentParam)
  const [attendance, setAttendance] = useState<AttendanceStatus>('present')
  const [date, setDate] = useState(todayInputValue())
  const [duration, setDuration] = useState(initialDuration)
  const [duplicateNote, setDuplicateNote] = useState<string | null>(null)
  const [source, setSource] = useState<ClassSource>('school')
  const [selectedSkills, setSelectedSkills] = useState<Skill[]>([])
  const [drafts, setDrafts] = useState<DraftBySkill>(() => createAllSkillDrafts('A2/B1'))
  const [lessonTopic, setLessonTopic] = useState('')
  const [topicBlocks, setTopicBlocks] = useState<SessionTopicBlock[]>([])
  const [nextLessonTopic, setNextLessonTopic] = useState('')
  const [emotion, setEmotion] = useState<SessionEmotion | undefined>(undefined)
  const [previousHomeworkFeedback, setPreviousHomeworkFeedback] = useState<
    PreviousHomeworkFeedback[]
  >([])
  const [homeworkSaving, setHomeworkSaving] = useState(false)
  const [homeworkSaved, setHomeworkSaved] = useState(false)
  const [homeworkError, setHomeworkError] = useState<string | null>(null)
  const [editHydratedId, setEditHydratedId] = useState('')
  const [task, setTask] = useState('')
  const [notes, setNotes] = useState('')
  const [skillNotes, setSkillNotes] = useState<Partial<Record<Skill, string>>>({})
  const [homeworkNote, setHomeworkNote] = useState('')
  const [linkedHomeworkId, setLinkedHomeworkId] = useState('')
  const [vocabulary, setVocabulary] = useState<SessionVocabItem[]>([])
  const [isExam, setIsExam] = useState(false)
  const [examTitle, setExamTitle] = useState('')
  const [examScore, setExamScore] = useState('')
  const [examMaxScore, setExamMaxScore] = useState('')
  const [examPercentage, setExamPercentage] = useState('')
  const [examFeedback, setExamFeedback] = useState('')
  const [examErrorNotes, setExamErrorNotes] = useState('')
  const [examLink, setExamLink] = useState('')
  const [examSource, setExamSource] = useState('')
  // Stable id for an unsaved session that has started a SayarCheck link.
  const [newSessionId, setNewSessionId] = useState('')
  const [sayarCheckImportOpen, setSayarCheckImportOpen] = useState(false)
  const [slidesLink, setSlidesLink] = useState('')
  const [nextClassCue, setNextClassCue] = useState('')
  const homeworkSectionRef = useRef<HTMLDivElement>(null)
  const [flaggedErrors, setFlaggedErrors] = useState<string[]>([])
  const [checkedDiagnosticIds, setCheckedDiagnosticIds] = useState<string[]>([])
  const [flaggedDiagnosticIds, setFlaggedDiagnosticIds] = useState<string[]>([])
  const [customFlag, setCustomFlag] = useState('')
  const [flagDrawerOpen, setFlagDrawerOpen] = useState(false)
  const [classSchoolId, setClassSchoolId] = useState('')
  const [classAttendance, setClassAttendance] =
    useState<Record<string, AttendanceStatus>>(CLASS_ATTENDANCE_DEFAULT)
  const [errors, setErrors] = useState<FormErrors>({})
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveProgress, setSaveProgress] = useState<string | null>(null)
  const [savedRecap, setSavedRecap] = useState<{ session: SessionLog; student: Student } | null>(null)
  const [recapCopied, setRecapCopied] = useState(false)
  const [recapLang, setRecapLang] = useState<ShareLang>('en')
  const [presetNote, setPresetNote] = useState<string | null>(null)
  const [reflectionMode, setReflectionMode] = useState<LogReflectionMode>('quick')
  const [recoveredDraftAt, setRecoveredDraftAt] = useState<string | null>(null)
  const [cueBank, setCueBank] = useState<string[]>(() => readCueBank())
  const [pulseDraft, setPulseDraft] = useState<ConfidencePulseDraft>({
    accuracy: null,
    hesitation: null,
  })
  const [pinnedChecks, setPinnedChecks] = useState<PinnedCheck[]>([])
  const [helperNote, setHelperNote] = useState<string | null>(null)
  const [suggestionWhy, setSuggestionWhy] = useState(false)
  const [lastDeletedHomework, setLastDeletedHomework] = useState<HomeworkRecord | null>(null)

  const formRef = useRef<HTMLFormElement>(null)
  const appliedParam = useRef('')
  const appliedSchoolParam = useRef('')
  const injectedCarryoverRef = useRef('')
  const carryoverRef = useRef<HTMLElement>(null)
  const undoHomeworkTimer = useRef<number | null>(null)
  const hydratedEditId = useRef('')
  const reflectionInsertionKeys = useRef<Map<string, string>>(new Map())

  useEffect(
    () => () => {
      if (undoHomeworkTimer.current) window.clearTimeout(undoHomeworkTimer.current)
    },
    [],
  )

  const schoolById = useMemo(
    () => new Map(schools.map((school) => [school.id, school])),
    [schools],
  )
  const sortedStudents = useMemo(
    () => [...students].sort((a, b) => a.name.localeCompare(b.name)),
    [students],
  )
  const selectedStudent = students.find((student) => student.id === studentId)
  const selectedSchool = selectedStudent ? schoolById.get(selectedStudent.schoolId) : undefined
  const activeLinkSessionId = isEditing ? editSessionId : newSessionId
  const linkedExamAssignment = useMemo(
    () =>
      selectedStudent
        ? findExamAssignment(
            examAssignments,
            selectedStudent.id,
            activeLinkSessionId,
          )
        : null,
    [examAssignments, selectedStudent, activeLinkSessionId],
  )

  const classSchool = mode === 'class' ? schoolById.get(classSchoolId) : undefined
  const classStudents = useMemo(
    () => students.filter((student) => student.schoolId === classSchoolId),
    [students, classSchoolId],
  )

  // Level is inherited from the learner's profile (or the group in class mode),
  // never chosen separately on the log screen.
  const effectiveLevel: CEFRLevel =
    mode === 'class'
      ? (classSchool?.level ?? 'A1.1')
      : (selectedStudent?.level ?? 'A1.1')
  const effectiveBand = bandForLevel(effectiveLevel)

  const today = todayInputValue()
  const durationNumber = Number(duration)

  const applyStudent = useCallback(
    (student: Student) => {
      const school = schoolById.get(student.schoolId)
      const focusSkills: Skill[] = student.focusSkills ?? []
      const band = bandForLevel(student.level)
      const baseDrafts = createAllSkillDrafts(band)
      const draft = readStudentSessionDraft(student.id)

      const seededTopic = (student.nextLessonTopic ?? '').trim()
      setStudentId(student.id)
      setSource(effectiveStudentSource(student, school))
      setAttendance('present')
      setNextLessonTopic('')
      setTopicBlocks(seededTopic ? [{ id: `topic_${Date.now()}`, title: seededTopic, focus: '', notes: '' }] : [])
      setLessonTopic(seededTopic)
      setEmotion(undefined)
      setPreviousHomeworkFeedback(deriveHomeworkFeedbackRows(student))
      setHomeworkSaved(false)
      setHomeworkError(null)
      setTask('')
      setNotes('')
      setSkillNotes({})
      setHomeworkNote('')
      setLinkedHomeworkId('')
      setVocabulary([])
      setNewSessionId('')
      setIsExam(false)
      setExamTitle('')
      setExamScore('')
      setExamMaxScore('')
      setExamPercentage('')
      setExamFeedback('')
      setExamErrorNotes('')
      setExamLink('')
      setExamSource('')
      setSlidesLink('')
      setNextClassCue('')
      setFlaggedErrors([])
      setCheckedDiagnosticIds([])
      setFlaggedDiagnosticIds([])
      setCustomFlag('')
      setFlagDrawerOpen(false)
      setErrors({})
      setSaveError(null)
      setDuplicateNote(null)
      setPresetNote(null)
      setRecoveredDraftAt(null)
      setPulseDraft({ accuracy: null, hesitation: null })
      setPinnedChecks([])
      setHelperNote(null)
      setSuggestionWhy(false)
      injectedCarryoverRef.current = ''

      if (draft) {
        // Restore the saved per-student draft (localStorage), upgrading any
        // legacy checklist ids onto the 5-sub-skill Cambridge Tier 2 list.
        const restoredDrafts = SKILLS.reduce((acc, skill) => {
          const saved = draft.drafts[skill] ?? []
          acc[skill] =
            saved.length > 0 ? normalizeDraftToAssessment(skill, saved, band) : baseDrafts[skill]
          return acc
        }, {} as DraftBySkill)
        setSelectedSkills(SKILLS.filter((skill) => draft.selectedSkills.includes(skill)))
        setDrafts(restoredDrafts)
        setDate(draft.date || todayInputValue())
        setDuration(draft.duration || '90')
        setAttendance(draft.attendance)
        setSource(draft.source)
        setLessonTopic(draft.lessonTopic)
        setTopicBlocks(
          draft.topicBlocks && draft.topicBlocks.length > 0
            ? draft.topicBlocks
            : draft.lessonTopic.trim()
              ? [
                  {
                    id: `legacy-draft-${student.id}`,
                    title: draft.lessonTopic.trim(),
                    focus: '',
                    notes: '',
                  },
                ]
              : [],
        )
        setEmotion(draft.emotion)
        setPreviousHomeworkFeedback(
          draft.previousHomeworkFeedback ?? deriveHomeworkFeedbackRows(student),
        )
        setNextLessonTopic(draft.nextLessonTopic)
        setTask(draft.task)
        setNotes(draft.notes)
        setSkillNotes(draft.skillNotes)
        setHomeworkNote(draft.homeworkNote)
        setLinkedHomeworkId(draft.linkedHomeworkId ?? '')
        setVocabulary(draft.vocabulary ?? [])
        setNewSessionId(draft.sessionId ?? '')
        setIsExam(draft.isExam === true)
        setExamTitle(draft.examTitle ?? '')
        setNextClassCue(draft.nextClassCue)
        setFlaggedErrors(draft.flaggedErrors)
        setCheckedDiagnosticIds(draft.checkedDiagnosticIds)
        setFlaggedDiagnosticIds(draft.flaggedDiagnosticIds)
        setReflectionMode(draft.reflectionMode)
        if (draft.confidencePulse) setPulseDraft(draft.confidencePulse)
        if (draft.pinnedChecks) setPinnedChecks(draft.pinnedChecks)
        setRecoveredDraftAt(draft.savedAt)
        return
      }

      setSelectedSkills(SKILLS.filter((skill) => focusSkills.includes(skill)))
      setDrafts(baseDrafts)
      setLessonTopic('')
      setTopicBlocks([])
      setEmotion(undefined)
      setPreviousHomeworkFeedback(deriveHomeworkFeedbackRows(student))
    },
    [schoolById],
  )

  const applyClassSchool = useCallback(
    (nextSchoolId: string) => {
      const school = schoolById.get(nextSchoolId)
      const focusSkills: Skill[] =
        school?.focusSkills && school.focusSkills.length > 0
          ? school.focusSkills
          : [...DEFAULT_FOCUS_SKILLS]
      const members = students.filter((student) => student.schoolId === nextSchoolId)
      const band = bandForLevel(school?.level ?? 'A1.1')

      setClassSchoolId(nextSchoolId)
      setSource(school?.source ?? 'school')
      setSelectedSkills(SKILLS.filter((skill) => focusSkills.includes(skill)))
      setDrafts(createAllSkillDrafts(band))
      setLessonTopic('')
      setTopicBlocks([])
      setNextLessonTopic('')
      setEmotion(undefined)
      setPreviousHomeworkFeedback([])
      setTask('')
      setNotes('')
      setSkillNotes({})
      setHomeworkNote('')
      setLinkedHomeworkId('')
      setVocabulary([])
      setNewSessionId('')
      setIsExam(false)
      setExamTitle('')
      setExamScore('')
      setExamMaxScore('')
      setExamPercentage('')
      setExamFeedback('')
      setExamErrorNotes('')
      setExamLink('')
      setExamSource('')
      setSlidesLink('')
      setNextClassCue('')
      setFlaggedErrors([])
      setCheckedDiagnosticIds([])
      setFlaggedDiagnosticIds([])
      setCustomFlag('')
      setFlagDrawerOpen(false)
      setClassAttendance(
        Object.fromEntries(members.map((member) => [member.id, 'present' as AttendanceStatus])),
      )
      setErrors({})
      setSaveError(null)
      setPresetNote(null)
      setRecoveredDraftAt(null)
      setPulseDraft({ accuracy: null, hesitation: null })
      setPinnedChecks([])
      setHelperNote(null)
      setSuggestionWhy(false)
      injectedCarryoverRef.current = ''
    },
    [schoolById, students],
  )

  // Apply a `?student=` deep link once (e.g. from the profile "Log session" button).
  useEffect(() => {
    if (isEditing) return
    if (!studentParam || appliedParam.current === studentParam || status === 'loading') return
    const student = students.find((item) => item.id === studentParam)
    if (!student) return
    appliedParam.current = studentParam
    setMode('individual')
    applyStudent(student)
  }, [studentParam, students, status, applyStudent, isEditing])

  // Apply a `?school=` deep link once (e.g. from Today's Classes or the Calendar).
  useEffect(() => {
    if (isEditing) return
    if (!schoolParam || appliedSchoolParam.current === schoolParam || status === 'loading') return
    const school = schools.find((item) => item.id === schoolParam)
    if (!school) return
    appliedSchoolParam.current = schoolParam
    setMode('class')
    applyClassSchool(school.id)
  }, [schoolParam, schools, status, applyClassSchool, isEditing])

  // Hydrate the complete logger state when editing an existing session. Edit
  // drafts live under a session-scoped key and never touch per-student new
  // session drafts.
  useEffect(() => {
    if (!editSessionId) {
      hydratedEditId.current = ''
      return
    }
    if (!editingSession || status === 'loading') return
    if (hydratedEditId.current === editSessionId) return
    hydratedEditId.current = editSessionId
    const student = students.find((item) => item.id === editingSession.studentId)
    const editDraft = readEditSessionDraft(editSessionId)
    const source = editDraft ?? buildEditSource(editingSession, student)
    setMode('individual')
    setStudentId(editingSession.studentId)
    setSource(source.source)
    setAttendance(source.attendance)
    setDate(source.date)
    setDuration(source.duration || '90')
    setSelectedSkills(SKILLS.filter((skill) => source.selectedSkills.includes(skill)))
    setDrafts(source.drafts as DraftBySkill)
    setLessonTopic(source.lessonTopic)
    setTopicBlocks(
      source.topicBlocks && source.topicBlocks.length > 0
        ? source.topicBlocks
        : source.lessonTopic.trim()
          ? [
              {
                id: `legacy-topic-${editingSession.id}`,
                title: source.lessonTopic.trim(),
                focus: '',
                notes: '',
              },
            ]
          : [],
    )
    setNextLessonTopic(source.nextLessonTopic)
    setEmotion(source.emotion)
    setPreviousHomeworkFeedback(
      source.previousHomeworkFeedback ?? deriveHomeworkFeedbackRows(student),
    )
    setTask(source.task)
    setNotes(source.notes)
    setSkillNotes(source.skillNotes ?? {})
    setHomeworkNote(source.homeworkNote)
    setLinkedHomeworkId(source.linkedHomeworkId ?? editingSession.linkedHomeworkId ?? '')
    setVocabulary(source.vocabulary ?? editingSession.vocabulary ?? [])
    setNewSessionId('')
    setIsExam(source.isExam === true || editingSession.isExam === true)
    setExamTitle(source.examTitle ?? editingSession.examTitle ?? '')
    setExamScore(
      editingSession.examScore !== undefined ? String(editingSession.examScore) : '',
    )
    setExamMaxScore(
      editingSession.examMaxScore !== undefined ? String(editingSession.examMaxScore) : '',
    )
    setExamPercentage(
      editingSession.examPercentage !== undefined
        ? String(editingSession.examPercentage)
        : '',
    )
    setExamFeedback(editingSession.examFeedback ?? '')
    setExamErrorNotes(editingSession.examErrorNotes ?? '')
    setExamLink(editingSession.examLink ?? '')
    setExamSource(editingSession.examSource ?? '')
    setNextClassCue(source.nextClassCue)
    setFlaggedErrors(source.flaggedErrors)
    setCheckedDiagnosticIds(source.checkedDiagnosticIds)
    setFlaggedDiagnosticIds(source.flaggedDiagnosticIds)
    setReflectionMode(source.reflectionMode)
    setPulseDraft(
      source.confidencePulse
        ? {
            accuracy: source.confidencePulse.accuracy,
            hesitation: source.confidencePulse.hesitation,
          }
        : { accuracy: null, hesitation: null },
    )
    setPinnedChecks(source.pinnedChecks ?? [])
    setHomeworkSaved(false)
    setHomeworkError(null)
    setErrors({})
    setSaveError(null)
    setDuplicateNote(null)
    setPresetNote(null)
    setHelperNote(null)
    setSuggestionWhy(false)
    setRecoveredDraftAt(editDraft ? editDraft.savedAt : null)
    injectedCarryoverRef.current = ''
    setEditHydratedId(editSessionId)
  }, [editSessionId, editingSession, students, status])

  // Keep the CEFR guidance text in sync when the band changes without
  // discarding any ratings or custom items already entered.
  useEffect(() => {
    setDrafts((current) => refreshDraftGuidance(current, effectiveBand))
  }, [effectiveBand])

  const selectedChecks = useMemo(
    () => collectSubskillChecks(drafts, selectedSkills),
    [drafts, selectedSkills],
  )
  const selectedSubskills = useMemo(
    () => collectSelectedSubskillIds(drafts, selectedSkills),
    [drafts, selectedSkills],
  )
  const skillPercentages = useMemo(
    () => buildSkillPercentages(selectedChecks),
    [selectedChecks],
  )
  const overallPercentage = useMemo(
    () => calculateOverallPercentage(selectedChecks),
    [selectedChecks],
  )
  const lightCounts = useMemo(() => countTrafficLights(selectedChecks), [selectedChecks])
  const needsImprovement = useMemo(
    () => checksNeedingImprovement(selectedChecks),
    [selectedChecks],
  )
  const overallBand = overallPercentage === null ? null : getScoreBand(overallPercentage)

  const recentSessions = useMemo(() => {
    if (!selectedStudent) return []
    return sortSessionsDesc(
      sessions.filter((session) => session.studentId === selectedStudent.id),
    ).slice(0, 3)
  }, [sessions, selectedStudent])

  const classAttendanceCounts = useMemo(() => {
    const counts: Record<AttendanceStatus, number> = { present: 0, late: 0, excused: 0, absent: 0 }
    classStudents.forEach((student) => {
      const state = classAttendance[student.id] ?? 'present'
      counts[state] += 1
    })
    return counts
  }, [classStudents, classAttendance])

  const presentOrLate = attendance === 'present' || attendance === 'late'

  const switchMode = (next: LogMode) => {
    if (isEditing || next === mode) return
    setErrors({})
    setSaveError(null)
    setSaveProgress(null)
    setMode(next)
    if (next === 'class') {
      const first =
        schools.find((school) => students.some((student) => student.schoolId === school.id)) ??
        schools[0]
      if (first) applyClassSchool(first.id)
    } else if (selectedStudent) {
      applyStudent(selectedStudent)
    }
  }

  const handleStudentChange = (nextId: string) => {
    if (isEditing) return
    setStudentId(nextId)
    if (errors.student) setErrors((current) => ({ ...current, student: undefined }))
    const student = students.find((item) => item.id === nextId)
    if (student) {
      applyStudent(student)
    } else {
      setSelectedSkills([])
      setSource('school')
      setLessonTopic('')
      setTopicBlocks([])
      setNextLessonTopic('')
      setEmotion(undefined)
      setPreviousHomeworkFeedback([])
      setHomeworkNote('')
      setLinkedHomeworkId('')
      setVocabulary([])
      setNewSessionId('')
      setIsExam(false)
      setExamTitle('')
      setExamScore('')
      setExamMaxScore('')
      setExamPercentage('')
      setExamFeedback('')
      setExamErrorNotes('')
      setExamLink('')
      setExamSource('')
      setAttendance('present')
    }
  }

  const handleClassSchoolChange = (nextId: string) => {
    if (errors.school) setErrors((current) => ({ ...current, school: undefined }))
    applyClassSchool(nextId)
  }

  const setStudentAttendance = (studentIdToSet: string, next: AttendanceStatus) => {
    setClassAttendance((previous) => ({ ...previous, [studentIdToSet]: next }))
    chime('check')
  }

  const bulkSetClassAttendance = (next: AttendanceStatus) => {
    setClassAttendance(
      Object.fromEntries(classStudents.map((student) => [student.id, next])) as Record<
        string,
        AttendanceStatus
      >,
    )
    chime('check')
  }

  const toggleSkill = (skill: Skill) => {
    setErrors((current) => ({ ...current, skills: undefined, checks: undefined }))
    setSelectedSkills((previous) =>
      previous.includes(skill)
        ? previous.filter((entry) => entry !== skill)
        : SKILLS.filter((entry) => entry === skill || previous.includes(entry)),
    )
  }

  const updateSkillDraft = (
    skill: Skill,
    update: (items: SubskillDraftItem[]) => SubskillDraftItem[],
  ) => {
    setErrors((current) => ({ ...current, checks: undefined }))
    setDrafts((current) => ({ ...current, [skill]: update(current[skill] ?? []) }))
  }

  const resetSkillDraft = (skill: Skill) => {
    setDrafts((current) => ({
      ...current,
      [skill]: createSubskillDraft(skill, effectiveBand),
    }))
    const diagnosticIds = new Set(
      ASSESSMENT_SUBSKILLS[skill].flatMap((subskill) =>
        subskill.tier3Checks.map((check) => check.id),
      ),
    )
    setCheckedDiagnosticIds((current) => current.filter((id) => !diagnosticIds.has(id)))
    setFlaggedDiagnosticIds((current) => current.filter((id) => !diagnosticIds.has(id)))
  }

  // Most recent session for the selected learner — powers "Duplicate last setup".
  const lastSession = useMemo(() => {
    if (!selectedStudent) return null
    return (
      sortSessionsDesc(sessions.filter((session) => session.studentId === selectedStudent.id))[0] ??
      null
    )
  }, [sessions, selectedStudent])

  const duplicateLastSetup = () => {
    if (!lastSession) return
    setDuration(String(lastSession.durationMin))
    setSelectedSkills(SKILLS.filter((skill) => skillsForSession(lastSession).includes(skill)))
    setTask(lastSession.task ?? '')
    setLessonTopic(lastSession.lessonTopic ?? '')
    setTopicBlocks(
      lastSession.topicBlocks && lastSession.topicBlocks.length > 0
        ? lastSession.topicBlocks.map((block) => ({ ...block }))
        : legacyTopicBlock(lastSession),
    )
    setEmotion(lastSession.emotion)
    setHomeworkNote(lastSession.homeworkNote ?? '')
    setNextClassCue(lastSession.nextClassCue ?? '')
    setFlaggedErrors(lastSession.flaggedErrors ?? [])
    setFlaggedDiagnosticIds(lastSession.flaggedDiagnosticIds ?? [])
    setAttendance('present')
    setErrors({})
    setSaveError(null)
    setDuplicateNote(
      `Reused the setup from ${formatRelativeDate(lastSession.date).toLowerCase()} — rate the sub-skills again for this session.`,
    )
  }

  // Most recent session that actually rated sub-skills (skips attendance-only rows).
  const lastCheckedSession = useMemo(() => {
    if (!selectedStudent) return null
    return (
      sortSessionsDesc(
        sessions.filter(
          (session) =>
            session.studentId === selectedStudent.id &&
            (session.subskillChecks?.length ?? 0) > 0,
        ),
      )[0] ?? null
    )
  }, [sessions, selectedStudent])

  // Previous session's red / yellow sub-skill items, carried over for re-checking.
  const carryoverChecks = useMemo(() => {
    if (!lastCheckedSession) return []
    const seen = new Set<string>()
    return checksNeedingImprovement(lastCheckedSession.subskillChecks ?? [])
      .map(canonicalizeSubskillCheck)
      .filter((check) => {
        const key = `${check.skill}|${check.label.trim().toLowerCase()}`
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
      .slice(0, 6)
  }, [lastCheckedSession])

  // Tier 3 diagnostics flagged during the last checked session, carried forward.
  const carryoverDiagnostics = useMemo(() => {
    if (!lastCheckedSession) return []
    const seen = new Set<string>()
    return (lastCheckedSession.flaggedDiagnosticIds ?? [])
      .flatMap((id) => {
        if (seen.has(id)) return []
        const entry = getDiagnosticCheck(id)
        if (entry) {
          seen.add(id)
          return [entry as {
            check: { id: string; labelEn: string; cambridgeFocus: CambridgeFocus }
            subskill: { skill: Skill }
          }]
        }
        const custom = customDiagnostics.find((item) => item.id === id && !item.deleted)
        if (!custom) return []
        seen.add(id)
        return [
          {
            check: {
              id: custom.id,
              labelEn: custom.labelEn,
              cambridgeFocus: custom.cambridgeFocus ?? ('communicative' as const),
            },
            subskill: { skill: custom.skill },
          },
        ]
      })
      .slice(0, 6)
  }, [lastCheckedSession, customDiagnostics])

  const pendingHomeworkItems = useMemo(
    () => (selectedStudent ? pendingHomework(selectedStudent.homework, today) : []),
    [selectedStudent, today],
  )
  const suggestion = useMemo(
    () => (selectedStudent ? suggestNextTopic(selectedStudent, sessions, today) : null),
    [selectedStudent, sessions, today],
  )

  // Scroll to the carryover strip when arriving from a Dashboard "Jump to carryover" prompt.
  useEffect(() => {
    if (location.hash !== '#log-carryover' || status === 'loading') return
    if (mode !== 'individual' || !selectedStudent) return
    const timer = window.setTimeout(() => {
      carryoverRef.current?.scrollIntoView({
        behavior: motionEnabled ? 'smooth' : 'auto',
        block: 'start',
      })
    }, 180)
    return () => window.clearTimeout(timer)
  }, [
    location.hash,
    mode,
    selectedStudent,
    status,
    motionEnabled,
    carryoverChecks.length,
    carryoverDiagnostics.length,
    pendingHomeworkItems.length,
  ])

  const carryoverDraftId = (check: SubskillCheck) =>
    `carryover-${check.skill.toLowerCase()}-${check.id}`.replace(/[^a-zA-Z0-9_-]+/g, '-')

  const toCarryoverDraft = (check: SubskillCheck, rating: TrafficLight | null): SubskillDraftItem => ({
    id: carryoverDraftId(check),
    label: check.label,
    prompt: check.prompt,
    guidance: 'Carried over from the last class for a quick re-check.',
    checked: true,
    rating,
    origin: 'custom',
  })

  const carryoverKey =
    !isEditing && mode === 'individual' && selectedStudent && lastCheckedSession
      ? `${selectedStudent.id}:${lastCheckedSession.id}`
      : ''

  // Pre-fill the current checklists with last class's red / yellow items once per student+session.
  useEffect(() => {
    if (!carryoverKey || carryoverChecks.length === 0) return
    if (injectedCarryoverRef.current === carryoverKey) return
    injectedCarryoverRef.current = carryoverKey
    setDrafts((current) => {
      const next: DraftBySkill = { ...current }
      let changed = false
      carryoverChecks.forEach((check) => {
        const items = next[check.skill] ?? []
        const label = check.label.trim().toLowerCase()
        const exists = items.some(
          (item) => item.id === carryoverDraftId(check) || item.label.trim().toLowerCase() === label,
        )
        if (exists) return
        next[check.skill] = [...items, toCarryoverDraft(check, null)]
        changed = true
      })
      return changed ? next : current
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carryoverKey, carryoverChecks])

  const carryoverRatingFor = (check: SubskillCheck): TrafficLight | null => {
    const items = drafts[check.skill] ?? []
    const carriedId = carryoverDraftId(check)
    const label = check.label.trim().toLowerCase()
    const match = items.find(
      (item) => item.id === carriedId || item.label.trim().toLowerCase() === label,
    )
    return match && match.checked ? match.rating : null
  }

  const rateCarryover = (check: SubskillCheck, rating: TrafficLight) => {
    setErrors((current) => ({ ...current, skills: undefined, checks: undefined }))
    setSelectedSkills((previous) =>
      previous.includes(check.skill)
        ? previous
        : SKILLS.filter((skill) => skill === check.skill || previous.includes(skill)),
    )
    setDrafts((current) => {
      const items = current[check.skill] ?? []
      const carriedId = carryoverDraftId(check)
      const label = check.label.trim().toLowerCase()
      const index = items.findIndex(
        (item) => item.id === carriedId || item.label.trim().toLowerCase() === label,
      )
      if (index >= 0) {
        return {
          ...current,
          [check.skill]: items.map((item, itemIndex) =>
            itemIndex === index ? { ...item, checked: true, rating } : item,
          ),
        }
      }
      return { ...current, [check.skill]: [...items, toCarryoverDraft(check, rating)] }
    })
    chime('check')
  }

  const yellowChecks = useMemo(
    () => selectedChecks.filter((check) => check.rating === 'yellow'),
    [selectedChecks],
  )
  const cautionChecks = useMemo(() => {
    const seen = new Set<string>()
    return selectedChecks
      .filter((check) => check.rating === 'red' || check.rating === 'yellow')
      .filter((check) => {
        const key = `${check.skill}|${check.label.trim().toLowerCase()}`
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
      .slice(0, 6)
  }, [selectedChecks])

  const bulkRateCarryover = (rating: TrafficLight) => {
    if (carryoverChecks.length === 0) return
    setErrors((current) => ({ ...current, skills: undefined, checks: undefined }))
    setSelectedSkills((previous) =>
      SKILLS.filter(
        (skill) =>
          previous.includes(skill) || carryoverChecks.some((check) => check.skill === skill),
      ),
    )
    setDrafts((current) => {
      const next: DraftBySkill = { ...current }
      carryoverChecks.forEach((check) => {
        const items = next[check.skill] ?? []
        const carriedId = carryoverDraftId(check)
        const label = check.label.trim().toLowerCase()
        const index = items.findIndex(
          (item) => item.id === carriedId || item.label.trim().toLowerCase() === label,
        )
        if (index >= 0) {
          next[check.skill] = items.map((item, itemIndex) =>
            itemIndex === index ? { ...item, checked: true, rating } : item,
          )
        } else {
          next[check.skill] = [...items, toCarryoverDraft(check, rating)]
        }
      })
      return next
    })
    setHelperNote(
      rating === 'green'
        ? `Marked all ${carryoverChecks.length} carried-over item${carryoverChecks.length === 1 ? '' : 's'} green.`
        : `Kept all ${carryoverChecks.length} carried-over item${carryoverChecks.length === 1 ? '' : 's'} at yellow to revisit.`,
    )
    chime('check')
  }

  const promoteYellowToGreen = () => {
    if (yellowChecks.length === 0) return
    const skillsWithYellow = new Set(yellowChecks.map((check) => check.skill))
    setDrafts((current) => {
      const next: DraftBySkill = { ...current }
      ;(Object.keys(next) as Skill[]).forEach((skill) => {
        if (!skillsWithYellow.has(skill)) return
        next[skill] = (next[skill] ?? []).map((item) =>
          item.checked && item.rating === 'yellow' ? { ...item, rating: 'green' } : item,
        )
      })
      return next
    })
    setHelperNote(
      `Promoted ${yellowChecks.length} yellow sub-skill${yellowChecks.length === 1 ? '' : 's'} to green.`,
    )
    chime('check')
  }

  const pinKeyFor = (check: Pick<SubskillCheck, 'skill' | 'label'>) =>
    `${check.skill}|${check.label.trim().toLowerCase()}`

  const togglePinnedCheck = (check: PinnedCheck) => {
    const key = pinKeyFor(check)
    const exists = pinnedChecks.some((item) => pinKeyFor(item) === key)
    if (exists) {
      setPinnedChecks(pinnedChecks.filter((item) => pinKeyFor(item) !== key))
      setHelperNote(`Unpinned “${check.label}” from the next class.`)
    } else {
      setPinnedChecks([
        ...pinnedChecks,
        {
          id: check.id,
          skill: check.skill,
          label: check.label,
          prompt: check.prompt,
        },
      ])
      setHelperNote(`Pinned “${check.label}” for a quick revisit next class.`)
    }
    chime('check')
  }

  const applySuggestedTopic = () => {
    if (!suggestion) return
    setNextLessonTopic(suggestion.topic)
    setHelperNote('Suggested topic applied to the next lesson plan.')
    chime('check')
  }

  const jumpToCarryover = () => {
    carryoverRef.current?.scrollIntoView({
      behavior: motionEnabled ? 'smooth' : 'auto',
      block: 'start',
    })
  }

  const handleHomeworkCycle = async (record: HomeworkRecord) => {
    if (!selectedStudent) return
    const current = effectiveHomeworkStatus(record, today)
    const next = nextHomeworkStatus(current)
    const now = nextIsoTimestamp()
    const nextList = (selectedStudent.homework ?? []).map((item) =>
      item.id === record.id ? { ...item, status: next, updatedAt: now } : item,
    )
    try {
      await updateStudent(selectedStudent.id, { homework: nextList })
      chime('check')
    } catch (error) {
      console.error('SayarLog: failed to update homework status.', error)
      setSaveError('Could not update homework status. Check your connection and try again.')
      chime('error')
    }
  }

  const handleDeleteHomework = async (record: HomeworkRecord) => {
    if (!selectedStudent) return
    const nextList = (selectedStudent.homework ?? []).filter((item) => item.id !== record.id)
    try {
      await updateStudent(selectedStudent.id, { homework: nextList })
      if (undoHomeworkTimer.current) window.clearTimeout(undoHomeworkTimer.current)
      setLastDeletedHomework(record)
      undoHomeworkTimer.current = window.setTimeout(() => setLastDeletedHomework(null), 5000)
      chime('toggle')
    } catch (error) {
      console.error('SayarLog: failed to delete homework.', error)
      setSaveError('Could not delete homework. Check your connection and try again.')
      chime('error')
    }
  }

  const handleUndoHomework = async () => {
    if (!selectedStudent || !lastDeletedHomework) return
    const restored: HomeworkRecord = { ...lastDeletedHomework, updatedAt: nextIsoTimestamp() }
    const nextList = [
      ...(selectedStudent.homework ?? []).filter((item) => item.id !== restored.id),
      restored,
    ]
    if (undoHomeworkTimer.current) {
      window.clearTimeout(undoHomeworkTimer.current)
      undoHomeworkTimer.current = null
    }
    setLastDeletedHomework(null)
    try {
      await updateStudent(selectedStudent.id, { homework: nextList })
      chime('check')
    } catch (error) {
      console.error('SayarLog: failed to restore homework.', error)
      setSaveError('Could not restore that homework item. Check your connection and try again.')
      chime('error')
    }
  }

  const toggleHomeworkPin = async (record: HomeworkRecord) => {
    if (!selectedStudent) return
    const now = nextIsoTimestamp()
    const nextList = (selectedStudent.homework ?? []).map((item) =>
      item.id === record.id
        ? {
            ...item,
            pinnedForNextClass: item.pinnedForNextClass ? undefined : true,
            updatedAt: now,
          }
        : item,
    )
    try {
      await updateStudent(selectedStudent.id, { homework: nextList })
      chime('check')
    } catch (error) {
      console.error('SayarLog: failed to pin homework.', error)
      setSaveError('Could not pin homework. Check your connection and try again.')
      chime('error')
    }
  }

  const handleSaveHomeworkFeedback = async () => {
    if (homeworkSaving) return
    const student = selectedStudent
    if (!student) return
    setHomeworkSaving(true)
    setHomeworkSaved(false)
    setHomeworkError(null)
    try {
      const rows = cleanHomeworkFeedback(previousHomeworkFeedback)
      if (isEditing && editingSession) {
        await updateSession(editingSession.id, {
          previousHomeworkFeedback: rows.length > 0 ? rows : undefined,
        })
      }
      const nextHomework = syncHomeworkFeedbackRows(
        student,
        rows,
        isEditing && editingSession ? editingSession.id : undefined,
      )
      if (nextHomework) await updateStudent(student.id, { homework: nextHomework })
      setHomeworkSaved(true)
      chime('check')
      window.setTimeout(() => setHomeworkSaved(false), 2400)
    } catch (error) {
      console.error('SayarLog: failed to save previous homework feedback.', error)
      setHomeworkError(FEATURE_COPY.en.homework.saveError)
      chime('error')
    } finally {
      setHomeworkSaving(false)
    }
  }

  const activePresets =
    mode === 'individual'
      ? (selectedSchool?.subskillPresets ?? [])
      : (classSchool?.subskillPresets ?? [])

  const studentCueBank = useMemo(() => {
    if (!selectedStudent) return []
    const cues: string[] = []
    const seen = new Set<string>()
    const studentSessions = sortSessionsDesc(
      sessions.filter((session) => session.studentId === selectedStudent.id),
    )
    for (const session of studentSessions) {
      const cue = (session.nextClassCue ?? '').trim()
      if (!cue) continue
      const key = cue.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      cues.push(cue)
      if (cues.length >= 4) break
    }
    return cues
  }, [sessions, selectedStudent])

  const availableCues = useMemo(
    () => mergeCueBank(cueBank, studentCueBank),
    [cueBank, studentCueBank],
  )

  const applyCueChip = (cue: string) => {
    setNextClassCue((current) => (current.trim() === cue ? '' : cue))
    chime('check')
  }

  const applyPreset = (preset: SubSkillPreset) => {
    setErrors((current) => ({ ...current, skills: undefined, checks: undefined }))
    const existingItems = drafts[preset.skill] ?? []
    const nextItems = [...existingItems]
    let added = 0
    preset.items.forEach((line, index) => {
      const candidate = createPresetDraftItem(preset.skill, line, preset.id, index)
      if (!candidate) return
      const label = candidate.label.trim().toLowerCase()
      const matchIndex = nextItems.findIndex(
        (item) => item.label.trim().toLowerCase() === label,
      )
      if (matchIndex >= 0) {
        if (!nextItems[matchIndex].checked) {
          nextItems[matchIndex] = { ...nextItems[matchIndex], checked: true }
          added += 1
        }
        return
      }
      nextItems.push(candidate)
      added += 1
    })
    setSelectedSkills((previous) =>
      previous.includes(preset.skill)
        ? previous
        : SKILLS.filter((skill) => skill === preset.skill || previous.includes(skill)),
    )
    if (added > 0) setDrafts((current) => ({ ...current, [preset.skill]: nextItems }))
    setPresetNote(
      added > 0
        ? `Added ${added} item${added === 1 ? '' : 's'} from “${preset.name}” to the ${preset.skill} checklist.`
        : `“${preset.name}” is already in the ${preset.skill} checklist.`,
    )
    chime('check')
  }

  const suggestedCue = useMemo(() => buildNextClassCue(selectedChecks), [selectedChecks])

  const toggleFlag = (tag: string) => {
    setFlaggedErrors((current) =>
      current.includes(tag) ? current.filter((entry) => entry !== tag) : [...current, tag],
    )
  }

  const addCustomFlag = () => {
    const tag = customFlag.trim()
    if (!tag) return
    setFlaggedErrors((current) => (current.includes(tag) ? current : [...current, tag]))
    setCustomFlag('')
  }

  const handleCustomFlagKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      addCustomFlag()
    }
  }

  const handleTopicBlocksChange = (next: SessionTopicBlock[]) => {
    setTopicBlocks(next)
    setLessonTopic(next.find((block) => block.title.trim())?.title.trim() ?? '')
  }

  const toggleEmotion = (value: SessionEmotion) => {
    setEmotion((current) => (current === value ? undefined : value))
    chime('check')
  }

  const setSkillNote = (skill: Skill, value: string) => {
    setSkillNotes((current) => {
      const next = { ...current }
      if (value.trim()) next[skill] = value.slice(0, 400)
      else delete next[skill]
      return next
    })
  }

  const toggleSkillNoteChip = (skill: Skill, chip: string) => {
    const current = skillNotes[skill] ?? ''
    const hasChip = current.toLowerCase().includes(chip.toLowerCase())
    if (hasChip) {
      const stripped = current
        .split(' · ')
        .filter((part) => part.trim().toLowerCase() !== chip.toLowerCase())
        .join(' · ')
      setSkillNote(skill, stripped)
    } else {
      setSkillNote(skill, current.trim() ? `${current.trim()} · ${chip}` : chip)
    }
  }

  const appendReflection = (template: string) => {
    setNotes((current) => {
      const trimmed = current.trimEnd()
      return trimmed ? `${trimmed}\n${template}` : template
    })
  }

  /** Tier 3 quick-check / flag toggles and 1-tap reflection insertion. */
  const toggleDiagnosticCheck = (id: string) => {
    setCheckedDiagnosticIds((current) =>
      current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id],
    )
  }

  const toggleDiagnosticFlag = (id: string) => {
    setFlaggedDiagnosticIds((current) =>
      current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id],
    )
    setCheckedDiagnosticIds((current) => (current.includes(id) ? current : [...current, id]))
  }

  const addDiagnosticReflection = (text: string, meta?: ReflectionInsertionMeta) => {
    const lines = text
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
    if (lines.length === 0) return
    const key = meta ? `${meta.kind}:${meta.id}` : null
    setNotes((current) => {
      const existing = current.toLowerCase()
      const storedLine = key ? reflectionInsertionKeys.current.get(key) : undefined
      if (storedLine && existing.includes(storedLine.toLowerCase())) return current
      const fresh = lines.filter(
        (line, index) =>
          !existing.includes(line.toLowerCase()) && lines.indexOf(line) === index,
      )
      if (fresh.length === 0) return current
      if (key) reflectionInsertionKeys.current.set(key, fresh[0])
      const trimmed = current.trimEnd()
      return trimmed ? `${trimmed}\n${fresh.join('\n')}` : fresh.join('\n')
    })
    setHelperNote('Added diagnostic check to the reflection notes.')
    chime('check')
  }

  const cleanSkillNotes = (): Partial<Record<Skill, string>> | undefined => {
    const cleaned: Partial<Record<Skill, string>> = {}
    ;(Object.keys(skillNotes) as Skill[]).forEach((skill) => {
      const value = (skillNotes[skill] ?? '').trim()
      if (value) cleaned[skill] = value
    })
    return Object.keys(cleaned).length > 0 ? cleaned : undefined
  }

  const activeSkillNotes = cleanSkillNotes()

  const draftSnapshot = useMemo<StudentSessionDraftInput>(
    () => ({
      ...(!isEditing && newSessionId ? { sessionId: newSessionId } : {}),
      date,
      duration,
      attendance,
      source,
      selectedSkills,
      selectedSubskills,
      drafts,
      flaggedDiagnosticIds,
      checkedDiagnosticIds,
      lessonTopic,
      nextLessonTopic,
      task,
      notes,
      skillNotes,
      homeworkNote,
      ...(linkedHomeworkId ? { linkedHomeworkId } : {}),
      ...(vocabulary.length > 0 ? { vocabulary } : {}),
      ...(isExam ? { isExam: true } : {}),
      ...(isExam && examTitle.trim() ? { examTitle: examTitle.trim() } : {}),
      nextClassCue,
      flaggedErrors,
      reflectionMode,
      ...(topicBlocks.length > 0 ? { topicBlocks } : {}),
      ...(emotion ? { emotion } : {}),
      ...(previousHomeworkFeedback.length > 0
        ? { previousHomeworkFeedback }
        : {}),
      ...(pulseDraft.accuracy && pulseDraft.hesitation
        ? {
            confidencePulse: {
              accuracy: pulseDraft.accuracy,
              hesitation: pulseDraft.hesitation,
            },
          }
        : {}),
      ...(pinnedChecks.length > 0 ? { pinnedChecks } : {}),
    }),
    [
      isEditing,
      newSessionId,
      date,
      duration,
      attendance,
      source,
      selectedSkills,
      selectedSubskills,
      drafts,
      flaggedDiagnosticIds,
      checkedDiagnosticIds,
      lessonTopic,
      nextLessonTopic,
      task,
      notes,
      skillNotes,
      homeworkNote,
      linkedHomeworkId,
      vocabulary,
      isExam,
      examTitle,
      nextClassCue,
      flaggedErrors,
      reflectionMode,
      topicBlocks,
      emotion,
      previousHomeworkFeedback,
      pulseDraft,
      pinnedChecks,
    ],
  )

  // Auto-save a per-student draft once the teacher has entered something.
  // Editing a past session writes to an isolated edit-draft key instead.
  useEffect(() => {
    if (savedRecap || saving) return
    if (isEditing) {
      const sessionId = editSessionId
      const timer = window.setTimeout(() => {
        if (hasSessionDraftContent(draftSnapshot)) {
          writeEditSessionDraft(sessionId, draftSnapshot)
        } else {
          clearEditSessionDraft(sessionId)
        }
      }, 350)
      return () => window.clearTimeout(timer)
    }
    if (mode !== 'individual' || !selectedStudent) return
    const studentId = selectedStudent.id
    const timer = window.setTimeout(() => {
      if (hasSessionDraftContent(draftSnapshot)) {
        writeStudentSessionDraft(studentId, draftSnapshot)
      } else {
        clearStudentSessionDraft(studentId)
      }
    }, 350)
    return () => window.clearTimeout(timer)
  }, [mode, selectedStudent, savedRecap, saving, draftSnapshot, isEditing, editSessionId])

  const resolveStudentCodeForLink = async (student: Student): Promise<string> => {
    const existing = normalizeStudentCode(student.studentCode)
    if (existing) return existing
    const code = generateStudentCode(students.map((item) => item.studentCode))
    await updateStudent(student.id, { studentCode: code })
    return code
  }

  const ensureLinkSessionId = (student: Student): string => {
    if (isEditing && editSessionId) return editSessionId
    const sessionId = newSessionId || newId()
    if (!newSessionId) setNewSessionId(sessionId)
    if (student) {
      // Persist synchronously before leaving for SayarCheck so a return to a
      // previously unsaved session restores the same id and draft.
      writeStudentSessionDraft(student.id, { ...draftSnapshot, sessionId })
    }
    return sessionId
  }

  const buildLinkContext = (
    student: Student,
    studentCode: string,
    sessionId: string,
  ): SayarCheckLinkContext => {
    const returnTo = buildSayarLogReturnUrl(
      window.location.origin,
      student.id,
      isEditing ? editSessionId : undefined,
    )
    if (!returnTo) throw new Error('Could not build the return link for SayarCheck.')
    return {
      baseUrl: sayarCheck.baseUrl,
      studentId: student.id,
      studentCode,
      sessionId,
      returnTo,
    }
  }

  const persistBeforeReturn = (
    student: Student,
    sessionId: string,
  ): void => {
    if (isEditing) {
      writeEditSessionDraft(sessionId, { ...draftSnapshot, sessionId })
    } else {
      writeStudentSessionDraft(student.id, { ...draftSnapshot, sessionId })
    }
  }

  const createNewExam = async (): Promise<void> => {
    const student = selectedStudent
    if (!student) throw new Error('Choose a student before creating an exam.')
    const studentCode = await resolveStudentCodeForLink(student)
    const sessionId = ensureLinkSessionId(student)
    persistBeforeReturn(student, sessionId)
    const url = buildNewExamUrl(
      buildLinkContext(student, studentCode, sessionId),
    )
    if (!url) throw new Error('Could not build the SayarCheck exam link.')
    window.location.assign(url)
  }

  const editLinkedExam = async (assignment: ExamAssignment): Promise<void> => {
    const student = selectedStudent
    if (!student) throw new Error('Choose a student before editing an exam.')
    const studentCode =
      normalizeStudentCode(assignment.studentCode) ??
      (await resolveStudentCodeForLink(student))
    const sessionId = ensureLinkSessionId(student)
    persistBeforeReturn(student, sessionId)
    const url = buildEditExamUrl(
      buildLinkContext(student, studentCode, sessionId),
      assignment.testId,
    )
    if (!url) throw new Error('Could not build the SayarCheck builder link.')
    window.location.assign(url)
  }

  const checkLinkedExam = async (assignment: ExamAssignment): Promise<void> => {
    const student = selectedStudent
    if (!student) throw new Error('Choose a student before checking an exam.')
    const studentCode =
      normalizeStudentCode(assignment.studentCode) ??
      (await resolveStudentCodeForLink(student))
    const sessionId = ensureLinkSessionId(student)
    persistBeforeReturn(student, sessionId)
    const url = buildExamCheckUrl(
      buildLinkContext(student, studentCode, sessionId),
      assignment.testId,
      assignment.firstAttemptId,
    )
    if (!url) throw new Error('Could not build the SayarCheck results link.')
    window.location.assign(url)
  }

  const linkExistingExam = async (
    input: string,
  ): Promise<ExamLinkAttemptResult> => {
    const student = selectedStudent
    if (!student) return { ok: false, error: 'Choose a student before linking an exam.' }
    const parsed = extractShareCodeOrTestId(input)
    const match = matchExamTest(parsed, sayarCheckTests)
    if (!match.ok) return { ok: false, error: match.message }
    if (!match.shareCode) {
      return {
        ok: false,
        error: 'This exam does not have a share code yet. Open it in SayarCheck and publish it first.',
      }
    }

    try {
      const studentCode = await resolveStudentCodeForLink(student)
      const sessionId = ensureLinkSessionId(student)
      persistBeforeReturn(student, sessionId)
      await createExamAssignment({
        studentId: student.id,
        studentCode,
        sessionId,
        testId: match.test.id,
        shareCode: match.shareCode,
        title: match.test.title,
      })
      return { ok: true }
    } catch (error) {
      return {
        ok: false,
        error:
          error instanceof Error && error.message.trim()
            ? error.message
            : 'Could not link this exam. Check your connection and try again.',
      }
    }
  }

  const unlinkExam = async (assignment: ExamAssignment): Promise<void> => {
    await unlinkExamAssignment(assignment.id)
  }

  // Desktop shortcuts: ⌘/Ctrl+Enter saves, Alt+1/2/3 switches note mode.
  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (savedRecap) return
      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
        if (saving) return
        event.preventDefault()
        formRef.current?.requestSubmit()
        return
      }
      if (event.altKey && !event.metaKey && !event.ctrlKey) {
        const byCode: Record<string, LogReflectionMode> = {
          Digit1: 'quick',
          Digit2: 'private',
          Digit3: 'telegram',
          Numpad1: 'quick',
          Numpad2: 'private',
          Numpad3: 'telegram',
        }
        const byKey: Record<string, LogReflectionMode> = {
          '1': 'quick',
          '2': 'private',
          '3': 'telegram',
        }
        const nextMode = byCode[event.code] ?? byKey[event.key]
        if (!nextMode) return
        event.preventDefault()
        setReflectionMode(nextMode)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [savedRecap, saving])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return

    const nextErrors: FormErrors = {}

    if (!date) nextErrors.date = 'Choose a date for this session.'
    else if (date > today) nextErrors.date = 'The date cannot be in the future.'
    if (!Number.isFinite(durationNumber) || durationNumber < 1 || durationNumber > 180) {
      nextErrors.duration = 'Enter a duration between 1 and 180 minutes.'
    }

    if (mode === 'individual') {
      const student = students.find((item) => item.id === studentId)
      if (!student) nextErrors.student = 'Select a student for this session.'
      if (attendance === 'present' || attendance === 'late') {
        if (selectedSkills.length === 0) {
          nextErrors.skills = 'Choose at least one skill for this session.'
        }
        if (selectedChecks.length === 0) {
          nextErrors.checks =
            'Rate at least one sub-skill with a traffic light so the session readiness can be shown.'
        }
      }
      setErrors(nextErrors)
      if (!student || Object.keys(nextErrors).length > 0) return

      setSaving(true)
      setSaveError(null)
      const attendanceOnly = attendance === 'excused' || attendance === 'absent'
      const skills = SKILLS.filter((skill) => selectedSkills.includes(skill))
      const fallbackSkill: Skill =
        skills[0] ??
        student.focusSkills?.[0] ??
        schoolById.get(student.schoolId)?.focusSkills?.[0] ??
        'Speaking'
      const overall = attendanceOnly ? 0 : (overallPercentage ?? 0)
      const nextTopic = nextLessonTopic.trim()
      const confidencePulse =
        pulseDraft.accuracy && pulseDraft.hesitation
          ? { accuracy: pulseDraft.accuracy, hesitation: pulseDraft.hesitation }
          : undefined
      const cleanedBlocks = cleanTopicBlocks(topicBlocks)
      const primaryTopic = cleanedBlocks[0]?.title || lessonTopic.trim()
      const cleanedFeedback = cleanHomeworkFeedback(previousHomeworkFeedback)
      const sessionPayload = {
        studentId: student.id,
        schoolId: student.schoolId || undefined,
        date,
        skill: attendanceOnly ? fallbackSkill : (skills[0] ?? fallbackSkill),
        skills: attendanceOnly ? [fallbackSkill] : skills,
        task: task.trim() || undefined,
        lessonTopic: primaryTopic || undefined,
        topicBlocks: cleanedBlocks.length > 0 ? cleanedBlocks : undefined,
        nextLessonTopic: nextTopic || undefined,
        attendance,
        attendanceOnly: attendanceOnly ? true : undefined,
        score: overall,
        durationMin: Math.round(durationNumber),
        level: effectiveLevel,
        source,
        subskillChecks: attendanceOnly ? [] : selectedChecks,
        selectedSubskills: attendanceOnly ? undefined : selectedSubskills,
        flaggedDiagnosticIds:
          attendanceOnly || flaggedDiagnosticIds.length === 0 ? undefined : flaggedDiagnosticIds,
        skillPercentages: attendanceOnly ? {} : skillPercentages,
        overallPercentage: overall,
        ratings: attendanceOnly ? {} : { ...skillPercentages },
        notes: notes.trim() || undefined,
        skillNotes: attendanceOnly ? undefined : activeSkillNotes,
        homeworkNote: isExam ? undefined : homeworkNote.trim() || undefined,
        slidesLink: isExam ? undefined : slidesLink.trim() || undefined,
        vocabulary:
          !isExam && cleanVocabulary(vocabulary).length > 0 ? cleanVocabulary(vocabulary) : undefined,
        ...(isExam ? { isExam: true } : {}),
        examTitle: isExam && examTitle.trim() ? examTitle.trim().slice(0, 160) : undefined,
        examScore: isExam && examScore.trim() !== '' && Number.isFinite(Number(examScore)) ? Number(examScore) : undefined,
        examMaxScore: isExam && examMaxScore.trim() !== '' && Number.isFinite(Number(examMaxScore)) ? Number(examMaxScore) : undefined,
        examPercentage: isExam && examPercentage.trim() !== '' && Number.isFinite(Number(examPercentage)) ? Number(examPercentage) : undefined,
        examFeedback: isExam && examFeedback.trim() ? examFeedback.trim() : undefined,
        examErrorNotes: isExam && examErrorNotes.trim() ? examErrorNotes.trim() : undefined,
        examLink: isExam && examLink.trim() ? examLink.trim() : undefined,
        examSource: isExam && examSource.trim() ? examSource.trim() : undefined,
        nextClassCue: nextClassCue.trim() || undefined,
        flaggedErrors: flaggedErrors.length > 0 ? flaggedErrors : undefined,
        emotion,
        previousHomeworkFeedback: cleanedFeedback.length > 0 ? cleanedFeedback : undefined,
        confidencePulse,
        pinnedChecks: pinnedChecks.length > 0 ? pinnedChecks : undefined,
      }

      if (isEditing) {
        if (!editingSession) {
          setSaving(false)
          setSaveError(FEATURE_COPY.en.edit.notFound)
          return
        }
        try {
          const feedbackHomework = syncHomeworkFeedbackRows(
            student,
            cleanedFeedback,
            editingSession.id,
          )
          const linkedHomework = reconcileLinkedHomework(
            feedbackHomework ?? student.homework ?? [],
            {
              sessionId: editingSession.id,
              linkedHomeworkId: editingSession.linkedHomeworkId ?? (linkedHomeworkId || undefined),
              homeworkNote,
              sessionDate: date,
              skill: sessionPayload.skill,
            },
          )
          const patch: Partial<Omit<SessionLog, 'id'>> = {
            ...sessionPayload,
            isExam: isExam ? true : undefined,
            linkedHomeworkId: linkedHomework.linkedHomeworkId,
          }
          await updateSession(editingSession.id, patch)
          if (cleanVocabulary(vocabulary).length > 0) {
            try {
              await saveSessionVocabulary(cleanVocabulary(vocabulary), [student.id], editingSession.id)
            } catch (vocabError) {
              console.warn('SayarLog: could not sync vocabulary to bank.', vocabError)
            }
          }
          if (nextTopic !== (student.nextLessonTopic ?? '')) {
            await updateStudent(student.id, { nextLessonTopic: nextTopic })
          }
          if (feedbackHomework || linkedHomework.changed) {
            try {
              await updateStudent(student.id, {
                homework: linkedHomework.homework,
                ...(linkedHomework.tombstones
                  ? {
                      homeworkTombstones: {
                        ...(student.homeworkTombstones ?? {}),
                        ...linkedHomework.tombstones,
                      },
                    }
                  : {}),
              })
            } catch (syncError) {
              console.warn('SayarLog: could not sync homework to learner.', syncError)
            }
          }
          clearEditSessionDraft(editingSession.id)
          setRecoveredDraftAt(null)
          const savedCue = nextClassCue.trim()
          if (savedCue) setCueBank(rememberCue(savedCue))
          chime('save')
          setSaving(false)
          setRecapCopied(false)
          setSavedRecap({ session: mergeSessionPatch(editingSession, patch), student })
          window.scrollTo({ top: 0, behavior: 'auto' })
        } catch (error) {
          console.error('SayarLog: failed to update session.', error)
          setSaveError(FEATURE_COPY.en.edit.saveError)
          chime('error')
          setSaving(false)
        }
        return
      }

      try {
        const saved = await addSession(sessionPayload, newSessionId || undefined)
        if (cleanVocabulary(vocabulary).length > 0) {
          try {
            await saveSessionVocabulary(cleanVocabulary(vocabulary), [student.id], saved.id)
          } catch (vocabError) {
            console.warn('SayarLog: could not sync vocabulary to bank.', vocabError)
          }
        }
        if (nextTopic !== (student.nextLessonTopic ?? '')) {
          await updateStudent(student.id, { nextLessonTopic: nextTopic })
        }
        const feedbackHomework = syncHomeworkFeedbackRows(
          student,
          cleanedFeedback,
          saved.id,
        )
        const linkedHomework = reconcileLinkedHomework(
          feedbackHomework ?? student.homework ?? [],
          {
            sessionId: saved.id,
            homeworkNote,
            sessionDate: date,
            skill: sessionPayload.skill,
          },
        )
        let savedSession = saved
        if (linkedHomework.linkedHomeworkId) {
          try {
            await updateSession(saved.id, {
              linkedHomeworkId: linkedHomework.linkedHomeworkId,
            })
            savedSession = { ...saved, linkedHomeworkId: linkedHomework.linkedHomeworkId }
          } catch (syncError) {
            console.warn('SayarLog: could not link homework to session.', syncError)
          }
        }
        if (feedbackHomework || linkedHomework.changed) {
          try {
            await updateStudent(student.id, {
              homework: linkedHomework.homework,
              ...(linkedHomework.tombstones
                ? {
                    homeworkTombstones: {
                      ...(student.homeworkTombstones ?? {}),
                      ...linkedHomework.tombstones,
                    },
                  }
                : {}),
            })
          } catch (syncError) {
            console.warn('SayarLog: could not sync homework to learner.', syncError)
          }
        }
        clearStudentSessionDraft(student.id)
        setNewSessionId('')
        setRecoveredDraftAt(null)
        const savedCue = nextClassCue.trim()
        if (savedCue) setCueBank(rememberCue(savedCue))
        chime('save')
        setSaving(false)
        setRecapCopied(false)
        setSavedRecap({ session: savedSession, student })
        window.scrollTo({ top: 0, behavior: 'auto' })
      } catch (error) {
        console.error('SayarLog: failed to save session.', error)
        setSaveError('Could not save this session. Check your connection and try again.')
        chime('error')
        setSaving(false)
      }
      return
    }

    // ------------------------------ class mode ------------------------------
    if (!classSchool) nextErrors.school = 'Choose a group or class for this register.'
    else if (classStudents.length === 0) {
      nextErrors.classStudents = 'This group has no students yet — add a student to it first.'
    }
    setErrors(nextErrors)
    if (!classSchool || classStudents.length === 0 || Object.keys(nextErrors).length > 0) return

    setSaving(true)
    setSaveError(null)
    setSaveProgress(`Saving 0 of ${classStudents.length}…`)

    const sharedSkills = SKILLS.filter((skill) => selectedSkills.includes(skill))
    const nextTopic = nextLessonTopic.trim()
    const classBlocks = cleanTopicBlocks(topicBlocks)
    const classPrimaryTopic = classBlocks[0]?.title || lessonTopic.trim()
    const classConfidencePulse =
      pulseDraft.accuracy && pulseDraft.hesitation
        ? { accuracy: pulseDraft.accuracy, hesitation: pulseDraft.hesitation }
        : undefined
    let saved = 0

    try {
      for (const member of classStudents) {
        const memberAttendance = classAttendance[member.id] ?? 'present'
        const attended = memberAttendance === 'present' || memberAttendance === 'late'
        const scored = attended && sharedSkills.length > 0 && selectedChecks.length > 0
        const fallbackSkill: Skill =
          sharedSkills[0] ??
          member.focusSkills?.[0] ??
          classSchool.focusSkills?.[0] ??
          'Speaking'
        const memberSkills = scored ? sharedSkills : [fallbackSkill]
        const overall = scored ? (overallPercentage ?? 0) : 0

        const classVocabulary = cleanVocabulary(vocabulary)
        const memberSession = await addSession({
          studentId: member.id,
          schoolId: classSchoolId,
          date,
          skill: memberSkills[0] ?? fallbackSkill,
          skills: memberSkills,
          task: task.trim() || undefined,
          lessonTopic: classPrimaryTopic || undefined,
          topicBlocks: classBlocks.length > 0 ? classBlocks : undefined,
          nextLessonTopic: nextTopic || undefined,
          attendance: memberAttendance,
          attendanceOnly: scored ? undefined : true,
          score: overall,
          durationMin: Math.round(durationNumber),
          level: effectiveLevel,
          source,
          subskillChecks: scored ? selectedChecks : [],
          selectedSubskills: scored ? selectedSubskills : undefined,
          flaggedDiagnosticIds:
            scored && flaggedDiagnosticIds.length > 0 ? flaggedDiagnosticIds : undefined,
          skillPercentages: scored ? skillPercentages : {},
          overallPercentage: overall,
          ratings: scored ? { ...skillPercentages } : {},
          notes: notes.trim() || undefined,
          skillNotes: scored ? activeSkillNotes : undefined,
          homeworkNote: homeworkNote.trim() || undefined,
          vocabulary: classVocabulary.length > 0 ? classVocabulary : undefined,
          ...(isExam ? { isExam: true } : {}),
          ...(isExam && examTitle.trim() ? { examTitle: examTitle.trim().slice(0, 160) } : {}),
          ...(isExam && examScore.trim() !== '' && Number.isFinite(Number(examScore))
            ? { examScore: Number(examScore) }
            : {}),
          ...(isExam && examMaxScore.trim() !== '' && Number.isFinite(Number(examMaxScore))
            ? { examMaxScore: Number(examMaxScore) }
            : {}),
          ...(isExam && examPercentage.trim() !== '' && Number.isFinite(Number(examPercentage))
            ? { examPercentage: Number(examPercentage) }
            : {}),
          ...(isExam && examFeedback.trim() ? { examFeedback: examFeedback.trim() } : {}),
          ...(isExam && examErrorNotes.trim()
            ? { examErrorNotes: examErrorNotes.trim() }
            : {}),
          ...(isExam && examLink.trim() ? { examLink: examLink.trim() } : {}),
          ...(isExam && examSource.trim() ? { examSource: examSource.trim() } : {}),
          nextClassCue: nextClassCue.trim() || undefined,
          flaggedErrors: scored && flaggedErrors.length > 0 ? flaggedErrors : undefined,
          emotion,
          confidencePulse: scored ? classConfidencePulse : undefined,
          pinnedChecks: scored && pinnedChecks.length > 0 ? pinnedChecks : undefined,
        })
        if (classVocabulary.length > 0) {
          try {
            await saveSessionVocabulary(classVocabulary, [member.id], memberSession.id)
          } catch (vocabError) {
            console.warn('SayarLog: could not sync class vocabulary to bank.', vocabError)
          }
        }
        if (homeworkNote.trim()) {
          const linked = reconcileLinkedHomework(member.homework ?? [], {
            sessionId: memberSession.id,
            homeworkNote,
            sessionDate: date,
            skill: memberSkills[0] ?? fallbackSkill,
          })
          if (linked.changed && linked.linkedHomeworkId) {
            await updateStudent(member.id, { homework: linked.homework })
            await updateSession(memberSession.id, { linkedHomeworkId: linked.linkedHomeworkId })
          }
        }
        if (nextTopic && nextTopic !== (member.nextLessonTopic ?? '')) {
          await updateStudent(member.id, { nextLessonTopic: nextTopic })
        }
        saved += 1
        setSaveProgress(`Saving ${saved} of ${classStudents.length}…`)
      }
      const savedCue = nextClassCue.trim()
      if (savedCue) setCueBank(rememberCue(savedCue))
      chime('success')
      navigate('/', { state: { classLogged: saved } })
    } catch (error) {
      console.error('SayarLog: failed to save class register.', error)
      setSaveError(
        `Saved ${saved} of ${classStudents.length} entries before an error occurred. Check your connection and try again.`,
      )
      chime('error')
      setSaving(false)
      setSaveProgress(null)
    }
  }

  const noStudents = students.length === 0
  const selectedSkillLabels = SKILLS.filter((skill) => selectedSkills.includes(skill))
  const selectedTag = resolveSchoolTag(source, schoolTags)

  const reflectionMeta =
    REFLECTION_MODES.find((option) => option.id === reflectionMode) ?? REFLECTION_MODES[0]

  const visibleReflectionTemplates = (REFLECTION_TEMPLATE_INDICES[reflectionMode] ?? [])
    .map((index) => LESSON_REFLECTION_TEMPLATES[index])
    .filter((value): value is string => typeof value === 'string')

  const catchLine = (chip: string) => `${CATCH_PREFIX}: ${chip}`

  const appendCatch = (chip: string) => {
    const line = catchLine(chip)
    setNotes((current) => {
      if (current.toLowerCase().includes(line.toLowerCase())) return current
      const trimmed = current.trimEnd()
      return trimmed ? `${trimmed}\n${line}` : line
    })
  }

  /** Clear a recovered draft and reset this student's composer to a fresh entry. */
  const discardRecoveredDraft = () => {
    if (isEditing && editingSession) {
      clearEditSessionDraft(editingSession.id)
      const student = students.find((item) => item.id === editingSession.studentId)
      const sourceState = buildEditSource(editingSession, student)
      setSource(sourceState.source)
      setAttendance(sourceState.attendance)
      setDate(sourceState.date)
      setDuration(sourceState.duration || '90')
      setSelectedSkills(SKILLS.filter((skill) => sourceState.selectedSkills.includes(skill)))
      setDrafts(sourceState.drafts as DraftBySkill)
      setLessonTopic(sourceState.lessonTopic)
      setTopicBlocks(sourceState.topicBlocks ?? [])
      setNextLessonTopic(sourceState.nextLessonTopic)
      setEmotion(sourceState.emotion)
      setPreviousHomeworkFeedback(
        sourceState.previousHomeworkFeedback ?? deriveHomeworkFeedbackRows(student),
      )
      setTask(sourceState.task)
      setNotes(sourceState.notes)
      setSkillNotes(sourceState.skillNotes ?? {})
      setHomeworkNote(sourceState.homeworkNote)
      setLinkedHomeworkId(sourceState.linkedHomeworkId ?? editingSession.linkedHomeworkId ?? '')
      setVocabulary(sourceState.vocabulary ?? editingSession.vocabulary ?? [])
      setIsExam(sourceState.isExam === true || editingSession.isExam === true)
      setExamTitle(sourceState.examTitle ?? editingSession.examTitle ?? '')
      setExamScore(
        editingSession.examScore !== undefined ? String(editingSession.examScore) : '',
      )
      setExamMaxScore(
        editingSession.examMaxScore !== undefined ? String(editingSession.examMaxScore) : '',
      )
      setExamPercentage(
        editingSession.examPercentage !== undefined
          ? String(editingSession.examPercentage)
          : '',
      )
      setExamFeedback(editingSession.examFeedback ?? '')
      setExamErrorNotes(editingSession.examErrorNotes ?? '')
      setExamLink(editingSession.examLink ?? '')
      setExamSource(editingSession.examSource ?? '')
      setNextClassCue(sourceState.nextClassCue)
      setFlaggedErrors(sourceState.flaggedErrors)
      setCheckedDiagnosticIds(sourceState.checkedDiagnosticIds)
      setFlaggedDiagnosticIds(sourceState.flaggedDiagnosticIds)
      setReflectionMode(sourceState.reflectionMode)
      setPulseDraft(
        sourceState.confidencePulse
          ? {
              accuracy: sourceState.confidencePulse.accuracy,
              hesitation: sourceState.confidencePulse.hesitation,
            }
          : { accuracy: null, hesitation: null },
      )
      setPinnedChecks(sourceState.pinnedChecks ?? [])
      setHomeworkSaved(false)
      setHomeworkError(null)
      setHelperNote(null)
      setSuggestionWhy(false)
      setRecoveredDraftAt(null)
      setDuplicateNote(null)
      setPresetNote(null)
      setErrors({})
      setSaveError(null)
      injectedCarryoverRef.current = ''
      return
    }
    if (!selectedStudent) return
    const student = selectedStudent
    const school = schoolById.get(student.schoolId)
    clearStudentSessionDraft(student.id)
    setSelectedSkills(SKILLS.filter((skill) => (student.focusSkills ?? []).includes(skill)))
    setDrafts(createAllSkillDrafts(bandForLevel(student.level)))
    setSource(effectiveStudentSource(student, school))
    setAttendance('present')
    setDate(todayInputValue())
    setDuration('90')
    setLessonTopic('')
    setTopicBlocks([])
    setEmotion(undefined)
    setPreviousHomeworkFeedback(deriveHomeworkFeedbackRows(student))
    setNextLessonTopic(student.nextLessonTopic ?? '')
    setTask('')
    setNotes('')
    setSkillNotes({})
    setHomeworkNote('')
    setLinkedHomeworkId('')
    setVocabulary([])
    setIsExam(false)
    setExamTitle('')
    setExamScore('')
    setExamMaxScore('')
    setExamPercentage('')
    setExamFeedback('')
    setExamErrorNotes('')
    setExamLink('')
    setExamSource('')
    setNextClassCue('')
    setFlaggedErrors([])
    setCheckedDiagnosticIds([])
    setFlaggedDiagnosticIds([])
    setCustomFlag('')
    setReflectionMode('quick')
    setPulseDraft({ accuracy: null, hesitation: null })
    setPinnedChecks([])
    setHelperNote(null)
    setHomeworkSaved(false)
    setHomeworkError(null)
    setSuggestionWhy(false)
    setRecoveredDraftAt(null)
    setDuplicateNote(null)
    setPresetNote(null)
    setErrors({})
    setSaveError(null)
    injectedCarryoverRef.current = ''
  }

  if (status === 'loading') return <PageLoader />

  if (isEditing && !editingSession) {
    return (
      <EmptyState
        icon={NotebookPen}
        title="Session not found"
        description={FEATURE_COPY.en.edit.notFound}
        action={
          <Link to="/log" className="btn btn-primary">
            Back to logger
          </Link>
        }
      />
    )
  }

  if (isEditing && editHydratedId !== editSessionId) return <PageLoader />

  const previewAttendanceSummary =
    mode === 'class' ? (
      <div className="mt-3 flex flex-wrap gap-1.5">
        {ATTENDANCE_STATUSES.map((status) => (
          <span key={status} className="att-pill" data-status={status}>
            <span className="att-dot" aria-hidden="true" />
            <span className="font-semibold tabular-nums">{classAttendanceCounts[status]}</span>
            <span>{ATTENDANCE_META[status].label}</span>
          </span>
        ))}
      </div>
    ) : (
      <div className="mt-2.5">
        <AttendancePill status={attendance} />
      </div>
    )

  const handleCopyRecap = async () => {
    if (!savedRecap) return
    const text = buildSessionRecap(savedRecap.session, savedRecap.student.name, recapLang)
    try {
      await navigator.clipboard.writeText(text)
      setRecapCopied(true)
      chime('check')
      window.setTimeout(() => setRecapCopied(false), 2600)
    } catch {
      setSaveError('Clipboard is unavailable in this browser — select the recap text to copy it.')
    }
  }

  if (savedRecap) {
    const recapSession = savedRecap.session
    const recapCopy = RECAP_LABELS[recapLang]
    const recapText = buildSessionRecap(recapSession, savedRecap.student.name, recapLang)
    const recapChecks = recapSession.subskillChecks ?? []
    const recapWins = greenWinChecks(recapChecks, recapLang, 4)
    const recapFocus = recapChecks.filter((check) => check.rating === 'red' || check.rating === 'yellow')
    const recapBand = recapSession.attendanceOnly
      ? null
      : getScoreBand(sessionOverallPercentage(recapSession))
    return (
      <motion.div
        initial={motionEnabled ? { opacity: 0, y: 8 } : false}
        animate={{ opacity: 1, y: 0 }}
        exit={motionEnabled ? { opacity: 0, y: -6 } : { opacity: 0 }}
        transition={{ duration: motionEnabled ? 0.2 : 0, ease: 'easeOut' }}
        className="density-stack"
      >
        <PageHeader
          eyebrow={isEditing ? FEATURE_COPY.en.edit.saved : 'Session saved'}
          title={isEditing ? 'Session updated' : 'Session logged'}
          subtitle={`${savedRecap.student.name}${
            recapSession.lessonTopic || recapSession.topicBlocks?.[0]?.title
              ? ` · ${recapSession.lessonTopic || recapSession.topicBlocks?.[0]?.title}`
              : ''
          }`}
        />

        <section
          className="glass card-pad rounded-[28px]"
          data-tint="sage"
          aria-label="Session saved recap"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sage-soft text-sage-strong">
                <CheckCircle2 size={21} aria-hidden="true" />
              </span>
              <div>
                <p className="eyebrow">Copy recap</p>
                <p className="mt-0.5 text-[13px] text-ink-soft">
                  Topic, green wins and the next focus — ready to paste to a parent or co-teacher.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <SegmentedControl<ShareLang>
                layoutId="log-recap-lang"
                label="Recap language"
                className="w-auto"
                value={recapLang}
                onChange={(lang) => {
                  setRecapLang(lang)
                  setRecapCopied(false)
                }}
                options={(['en', 'my'] as ShareLang[]).map((lang) => ({
                  id: lang,
                  label: SHARE_LANG_LABELS[lang],
                  className: classNames('px-3 py-1.5 text-[11.5px]', lang === 'my' && 'font-myanmar'),
                }))}
              />
              {recapBand ? (
                <span className={`band ${BAND_CLASS[recapBand.key]}`}>{recapBand.label}</span>
              ) : (
                <span className="chip px-2.5 py-1 text-[11px]">Attendance only</span>
              )}
            </div>
          </div>

          <pre
            className={classNames(
              'mt-4 whitespace-pre-wrap rounded-2xl border border-line bg-input px-4 py-3.5 font-sans text-[13px] leading-relaxed text-ink-soft',
              recapLang === 'my' && 'font-myanmar',
            )}
          >
            {recapText}
          </pre>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-sage-strong/25 bg-sage-soft/40 px-3.5 py-3">
              <p className={classNames('detail-label', recapLang === 'my' && 'font-myanmar')}>
                {recapCopy.greenWins}
              </p>
              {recapWins.length > 0 ? (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {recapWins.map((win) => (
                    <span
                      key={`${win.id}-${win.label}`}
                      className={classNames(
                        'chip px-2 py-0.5 text-[11px]',
                        recapLang === 'my' && 'font-myanmar',
                      )}
                    >
                      {win.display}
                    </span>
                  ))}
                </div>
              ) : (
                <p className={classNames('mt-1 text-[12px] text-ink-mute', recapLang === 'my' && 'font-myanmar')}>
                  {recapCopy.noGreen}
                </p>
              )}
            </div>
            <div className="rounded-2xl border border-line bg-input px-3.5 py-3">
              <p className={classNames('detail-label', recapLang === 'my' && 'font-myanmar')}>
                {recapCopy.nextFocus}
              </p>
              {recapFocus.length > 0 ? (
                <ul className="mt-1.5 space-y-1 text-[12px] text-ink-soft">
                  {recapFocus.slice(0, 3).map((check) => (
                    <li
                      key={`${check.skill}-${check.id}`}
                      className={classNames('flex items-center gap-1.5', recapLang === 'my' && 'font-myanmar')}
                    >
                      <span
                        className={classNames(
                          'h-2 w-2 shrink-0 rounded-full',
                          check.rating === 'red' ? 'bg-[var(--tl-red)]' : 'bg-[var(--tl-yellow)]',
                        )}
                        aria-hidden="true"
                      />
                      {subskillLabel(check, recapLang)}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-[12px] text-ink-mute">
                  {recapSession.nextLessonTopic
                    ? `${recapCopy.topic}: ${recapSession.nextLessonTopic}`
                    : recapCopy.continueFocus}
                </p>
              )}
            </div>
          </div>

          {saveError ? (
            <p role="alert" className="mt-3 text-[12px] leading-relaxed text-danger">
              {saveError}
            </p>
          ) : null}

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleCopyRecap()}
              className={classNames('btn', recapCopied ? 'btn-soft' : 'btn-primary')}
            >
              {recapCopied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
              {recapCopied ? recapCopy.copied : recapCopy.copyRecap}
            </button>
            <Link to={`/students/${savedRecap.student.id}`} className="btn btn-soft">
              Open profile
            </Link>
            <button
              type="button"
              onClick={() => {
                if (isEditing) {
                  setSavedRecap(null)
                  navigate('/log')
                  return
                }
                setSavedRecap(null)
                setSaveError(null)
                setLessonTopic('')
                setTopicBlocks([])
                setEmotion(undefined)
                setPreviousHomeworkFeedback(deriveHomeworkFeedbackRows(selectedStudent))
                setHomeworkSaved(false)
                setHomeworkError(null)
                setTask('')
                setNotes('')
                setSkillNotes({})
                setHomeworkNote('')
                setNextClassCue('')
                setFlaggedErrors([])
                setCheckedDiagnosticIds([])
                setFlaggedDiagnosticIds([])
                setPulseDraft({ accuracy: null, hesitation: null })
                setPinnedChecks([])
                setHelperNote(null)
                setSuggestionWhy(false)
                setDuplicateNote(null)
              }}
              className="btn btn-ghost"
            >
              {isEditing ? 'Back to new session' : 'Log another'}
            </button>
          </div>
        </section>

        <PostClassReflectionDeck session={recapSession} className="mt-4 backdrop-blur-xl" />
      </motion.div>
    )
  }

  const previousOverall =
    lastSession && lastSession.attendanceOnly !== true
      ? sessionOverallPercentage(lastSession)
      : null
  const previousCounts = lastSession
    ? countTrafficLights(lastSession.subskillChecks ?? [])
    : null
  const previousBand = previousOverall === null ? null : getScoreBand(previousOverall)
  const recoveredDraftLabel = recoveredDraftAt
    ? new Date(recoveredDraftAt).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : ''
  const canJumpToCarryover =
    carryoverChecks.length > 0 ||
    carryoverDiagnostics.length > 0 ||
    pendingHomeworkItems.length > 0
  const cancelEdit = () => {
    if (editSessionId) clearEditSessionDraft(editSessionId)
    navigate('/log')
  }
  const topNote = isEditing
    ? FEATURE_COPY.en.edit.hint
    : recoveredDraftAt
      ? `Draft recovered for ${selectedStudent?.name.split(' ')[0] ?? 'this learner'} — pick up where you left off.`
      : pendingHomeworkItems.length > 0
        ? `${pendingHomeworkItems.length} homework item${pendingHomeworkItems.length === 1 ? '' : 's'} carried forward — tap a status to cycle it.`
        : carryoverChecks.length > 0 || carryoverDiagnostics.length > 0
          ? `${carryoverChecks.length} red/yellow sub-skill${carryoverChecks.length === 1 ? '' : 's'}${carryoverDiagnostics.length > 0 ? ` + ${carryoverDiagnostics.length} flagged diagnostic${carryoverDiagnostics.length === 1 ? '' : 's'}` : ''} carried over from last class.`
          : suggestion
            ? `Suggested next topic: “${suggestion.topic}”.`
            : 'Rate sub-skills as you go — readiness updates live in the preview.'

  const applySayarCheckSubmission = (
    payload: SayarCheckPayload,
    submission: SayarCheckSubmission,
    student: Student,
  ) => {
    setIsExam(true)
    setExamTitle((submission.title || payload.title || '').slice(0, 160))
    setExamScore(String(submission.score))
    setExamMaxScore(
      submission.totalPossibleScore > 0 ? String(submission.totalPossibleScore) : '',
    )
    setExamPercentage(String(submission.percentage))
    const breakdown = formatSkillBreakdownSummary(submission.skillBreakdown)
    const feedbackParts = [
      breakdown ? `Skill breakdown: ${breakdown}` : '',
      submission.status === 'pending_review'
        ? 'Pending teacher review'
        : 'Graded via SayarCheck',
    ].filter(Boolean)
    setExamFeedback(feedbackParts.join(' · '))
    setExamErrorNotes('')
    const link =
      buildStudentExamLink(
        sayarCheck.baseUrl,
        payload.shareCode || payload.shareUrl,
        student.id,
      ) || payload.shareUrl
    if (link) setExamLink(link)
    setExamSource(sayarCheckSourceTag(submission.examId || payload.examId))
    chime('check')
  }

  return (
    <motion.div
      initial={motionEnabled ? { opacity: 0, y: 8 } : false}
      animate={{ opacity: 1, y: 0 }}
      exit={motionEnabled ? { opacity: 0, y: -6 } : { opacity: 0 }}
      transition={{ duration: motionEnabled ? 0.2 : 0, ease: 'easeOut' }}
      className="density-stack"
    >
      <PageHeader
        eyebrow={isEditing ? FEATURE_COPY.en.edit.banner : 'Log Session'}
        title={isEditing ? FEATURE_COPY.en.edit.banner : 'One session, focused skills'}
        subtitle={
          isEditing
            ? FEATURE_COPY.en.edit.hint
            : 'Log an individual micro-assessment or a whole group/class register with attendance, lesson topics, and session history.'
        }
        actions={
          !isEditing ? (
            <div
              role="tablist"
              aria-label="Log session or view history"
              className="inline-flex rounded-full border border-line bg-input p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={searchParams.get('tab') !== 'history'}
                onClick={() => {
                  const next = new URLSearchParams(searchParams)
                  next.delete('tab')
                  setSearchParams(next, { replace: true })
                }}
                className={classNames(
                  'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-colors',
                  searchParams.get('tab') !== 'history'
                    ? 'bg-[var(--accent-primary)] text-white shadow-sm'
                    : 'text-ink-soft hover:text-ink',
                )}
              >
                <NotebookPen size={14} aria-hidden="true" />
                Log session
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={searchParams.get('tab') === 'history'}
                onClick={() => {
                  const next = new URLSearchParams(searchParams)
                  next.set('tab', 'history')
                  setSearchParams(next, { replace: true })
                }}
                className={classNames(
                  'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-colors',
                  searchParams.get('tab') === 'history'
                    ? 'bg-[var(--accent-primary)] text-white shadow-sm'
                    : 'text-ink-soft hover:text-ink',
                )}
              >
                <HistoryIcon size={14} aria-hidden="true" />
                History
              </button>
            </div>
          ) : undefined
        }
      />

      {!isEditing && searchParams.get('tab') === 'history' ? (
        <HistoryPanel />
      ) : (
      <>

      {isEditing ? (
        <section
          aria-label={FEATURE_COPY.en.edit.banner}
          data-tint="amber"
          className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[color-mix(in_srgb,var(--amber)_45%,var(--line))] bg-amber-soft/35 px-3.5 py-2.5"
        >
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-[12.5px] font-medium text-ink">
              <NotebookPen size={14} aria-hidden="true" />
              {FEATURE_COPY.en.edit.banner}
              <span lang="my" className="font-myanmar my-safe text-[11px] font-normal text-ink-soft">
                {MY_COPY.features.edit.banner}
              </span>
            </p>
            <p className="mt-0.5 text-[11.5px] leading-snug text-ink-soft">
              {FEATURE_COPY.en.edit.hint}
            </p>
          </div>
          <button type="button" onClick={cancelEdit} className="btn btn-soft px-3 py-1.5 text-[12px]">
            {FEATURE_COPY.en.edit.cancel}
            <span lang="my" className="font-myanmar my-safe text-[10.5px] font-normal">
              {MY_COPY.features.edit.cancel}
            </span>
          </button>
        </section>
      ) : null}

      {/* Opening reminder (Next class cue from previous session) & Unreviewed homework jump chip */}
      {!isEditing && mode === 'individual' && selectedStudent ? (
        (() => {
          const studentSessions = sortSessionsDesc(
            sessions.filter((s) => s.studentId === selectedStudent.id),
          )
          const latestCue = studentSessions.find((s) => (s.nextClassCue ?? '').trim())?.nextClassCue?.trim()
          const lastNonExam = studentSessions.find((s) => !s.isExam)
          const unreviewedCount =
            selectedStudent.homework?.filter((h) => h.status !== 'reviewed' && !h.deleted).length ?? 0
          if (!latestCue && unreviewedCount === 0 && !lastNonExam) return null
          return (
            <div className="flex flex-wrap items-center gap-2.5">
              {latestCue ? (
                <div
                  data-tint="sage"
                  className="flex min-w-0 flex-1 items-start gap-2 rounded-2xl border border-line bg-sage-soft/50 px-3.5 py-2.5 text-[12.5px] text-ink"
                >
                  <Lightbulb size={15} className="mt-0.5 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
                  <div className="min-w-0">
                    <span className="font-medium text-ink">Next class cue: </span>
                    <span className="text-ink-soft">{latestCue}</span>
                  </div>
                </div>
              ) : null}
              {lastNonExam ? (
                <button
                  type="button"
                  onClick={() => {
                    const blocks = (lastNonExam.topicBlocks ?? []).map((b, idx) => ({
                      ...b,
                      id: `topic_${Date.now()}_${idx}`,
                    }))
                    setTopicBlocks(blocks)
                    setLessonTopic(lastNonExam.lessonTopic ?? blocks[0]?.title ?? '')
                    setTask(lastNonExam.task ?? '')
                    setVocabulary(lastNonExam.vocabulary ?? [])
                    setSlidesLink(lastNonExam.slidesLink ?? '')
                    setDate(todayInputValue())
                    setIsExam(false)
                    chime('check')
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-input px-3.5 py-2 text-[12px] font-medium text-ink-soft transition-colors hover:border-line-strong hover:text-ink"
                >
                  <Copy size={13} aria-hidden="true" />
                  Duplicate last session
                </button>
              ) : null}
              {unreviewedCount > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    homeworkSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[color-mix(in_srgb,var(--amber)_45%,var(--line))] bg-amber-soft/50 px-3.5 py-2 text-[12px] font-medium text-ink transition-colors hover:bg-amber-soft"
                >
                  <Clock size={13} aria-hidden="true" />
                  Unreviewed homework ({unreviewedCount})
                </button>
              ) : null}
            </div>
          )
        })()
      ) : null}

      {!noStudents ? (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-line bg-input px-3.5 py-2.5">
          <p className="min-w-0 flex-1 basis-full text-[12px] leading-snug text-ink-soft sm:basis-auto">
            {topNote}
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            {!isEditing ? (
              <>
                <button
                  type="button"
                  disabled={!suggestion}
                  title={
                    suggestion
                      ? `Apply “${suggestion.topic}” as the next lesson topic`
                      : 'Select a student to get a suggestion'
                  }
                  onClick={applySuggestedTopic}
                  className="btn btn-ghost px-2.5 py-1.5 text-[12px]"
                >
                  <Lightbulb size={13} aria-hidden="true" />
                  Suggest next topic
                </button>
                <button
                  type="button"
                  disabled={!canJumpToCarryover}
                  title={
                    canJumpToCarryover
                      ? 'Scroll to carried-over sub-skills and homework'
                      : 'Nothing carried over for this learner'
                  }
                  onClick={jumpToCarryover}
                  className="btn btn-ghost px-2.5 py-1.5 text-[12px]"
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  Jump to carryover
                </button>
              </>
            ) : null}
            <button
              type="button"
              disabled={!selectedStudent}
              title={selectedStudent ? 'Open the profile card export for this student' : 'Select a student first'}
              onClick={() => {
                if (selectedStudent) navigate(`/students/${selectedStudent.id}?export=overall`)
              }}
              className="btn btn-ghost px-2.5 py-1.5 text-[12px]"
            >
              <Download size={13} aria-hidden="true" />
              Export PNG
            </button>
          </div>
        </div>
      ) : null}

      {noStudents ? (
        <EmptyState
          icon={NotebookPen}
          title="Add a student first"
          description="Sessions are attached to a learner. Head back to the dashboard to add your first student."
          action={
            <Link to="/" className="btn btn-primary">
              Back to dashboard
            </Link>
          }
        />
      ) : (
        <form
          ref={formRef}
          onSubmit={handleSubmit}
          noValidate
          className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start"
        >
          {/* ------------------------------ form ------------------------------ */}
          <div className="glass min-w-0 space-y-6 rounded-[28px] p-5 sm:p-7">
            <AnimatePresence initial={false}>
              {mode === 'individual' && selectedStudent && recoveredDraftAt ? (
                <motion.section
                  aria-label="Recovered draft"
                  initial={motionEnabled ? { opacity: 0, y: -8 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: motionEnabled ? 0.24 : 0, ease: [0.22, 1, 0.36, 1] }}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sage-strong/30 bg-sage-soft/50 px-3.5 py-2.5"
                >
                  <p className="text-[12px] leading-snug text-ink-soft">
                    <span className="font-medium text-ink">Draft recovered</span> for{' '}
                    {selectedStudent.name.split(' ')[0]}{' '}
                    {recoveredDraftLabel ? `from ${recoveredDraftLabel}` : 'from this device'} —
                    saved automatically while you were typing.
                  </p>
                  <button
                    type="button"
                    onClick={discardRecoveredDraft}
                    className="btn btn-ghost px-2.5 py-1 text-[11.5px]"
                  >
                    Discard draft
                  </button>
                </motion.section>
              ) : null}
            </AnimatePresence>

            {!isEditing &&
            mode === 'individual' &&
            selectedStudent &&
            presentOrLate &&
            (carryoverChecks.length > 0 ||
              carryoverDiagnostics.length > 0 ||
              pendingHomeworkItems.length > 0) ? (
              <motion.section
                ref={carryoverRef}
                id="log-carryover"
                layout={motionEnabled}
                aria-label="Carryover from last class"
                initial={motionEnabled ? { opacity: 0, y: -6 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: motionEnabled ? 0.2 : 0, ease: 'easeOut' }}
                className="scroll-mt-24 rounded-2xl border border-[color-mix(in_srgb,var(--amber)_34%,var(--line))] bg-input p-3.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="flex items-center gap-1.5 text-[13px] font-medium text-ink">
                      <RotateCcw size={14} className="text-[var(--warm)]" aria-hidden="true" />
                      Carryover from last class
                    </p>
                    <p className="mt-0.5 text-[11.5px] leading-snug text-ink-mute">
                      {lastCheckedSession &&
                      (carryoverChecks.length > 0 || carryoverDiagnostics.length > 0)
                        ? `${formatRelativeDate(lastCheckedSession.date)} · ${[
                            carryoverChecks.length > 0
                              ? 'red & yellow sub-skills — tap a light to re-rate'
                              : null,
                            carryoverDiagnostics.length > 0
                              ? 'flagged Tier 3 diagnostic checks'
                              : null,
                          ]
                            .filter(Boolean)
                            .join(' + ')} carried over.`
                        : 'Unreviewed or overdue homework carried forward to this class.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {carryoverChecks.length > 0 ? (
                      <span className="chip px-2 py-0.5 text-[10.5px]">
                        {carryoverChecks.length} sub-skill{carryoverChecks.length === 1 ? '' : 's'}
                      </span>
                    ) : null}
                    {carryoverDiagnostics.length > 0 ? (
                      <span className="chip px-2 py-0.5 text-[10.5px]">
                        {carryoverDiagnostics.length} flagged diagnostic
                        {carryoverDiagnostics.length === 1 ? '' : 's'}
                      </span>
                    ) : null}
                    {pendingHomeworkItems.length > 0 ? (
                      <span className="chip px-2 py-0.5 text-[10.5px]">
                        {pendingHomeworkItems.length} homework
                      </span>
                    ) : null}
                  </div>
                </div>

                {carryoverChecks.length > 0 ? (
                  <>
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => bulkRateCarryover('green')}
                        title="Quick-fill: rate every carried-over sub-skill green"
                        className="btn btn-soft px-2.5 py-1 text-[11px]"
                      >
                        <CheckCheck size={12} aria-hidden="true" />
                        All green
                      </button>
                      <button
                        type="button"
                        onClick={() => bulkRateCarryover('yellow')}
                        title="Quick-fill: keep every carried-over sub-skill yellow"
                        className="btn btn-soft px-2.5 py-1 text-[11px]"
                      >
                        <RotateCcw size={12} aria-hidden="true" />
                        Keep all yellow
                      </button>
                      <span className="text-[10.5px] text-ink-mute">
                        bulk re-check · keyboard friendly
                      </span>
                    </div>
                    <ul className="mt-2.5 grid gap-1.5">
                      {carryoverChecks.map((check) => {
                        const current = carryoverRatingFor(check)
                        return (
                          <motion.li
                            key={`${check.skill}-${check.id}`}
                            layout={motionEnabled}
                            initial={motionEnabled ? { opacity: 0, y: 4 } : false}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: motionEnabled ? 0.2 : 0, ease: 'easeOut' }}
                            className="rounded-xl"
                          >
                            <SwipeRow
                              onSwipeRight={() => rateCarryover(check, 'green')}
                              onSwipeLeft={() => rateCarryover(check, 'yellow')}
                              swipeRightLabel="Rate green"
                              swipeRightLabelMy={MY_COPY.swipe.rateGreen}
                              swipeRightHint={MY_COPY.swipe.advanceHint}
                              swipeLeftLabel="Rate yellow"
                              swipeLeftLabelMy={MY_COPY.swipe.rateYellow}
                              swipeLeftHint={MY_COPY.swipe.deleteHint}
                              rightIcon={<Check size={13} aria-hidden="true" />}
                              leftIcon={<RotateCcw size={13} aria-hidden="true" />}
                              className="rounded-xl border border-line"
                              foregroundClassName="bg-[var(--chip-bg)] px-2.5 py-2"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex min-w-0 flex-1 items-center gap-2">
                                  <span
                                    className="skill-chip shrink-0"
                                    data-skill={check.skill}
                                    style={skillStyle(check.skill)}
                                  >
                                    <SkillIcon skill={check.skill} size={11} />
                                    {check.skill}
                                  </span>
                                  <span
                                    className="min-w-0 truncate text-[12px] font-medium text-ink-soft"
                                    title={check.label}
                                  >
                                    {check.label}
                                  </span>
                                </div>
                                <div className="flex shrink-0 items-center gap-2">
                                  <span
                                    className="inline-flex items-center gap-1 text-[10.5px] text-ink-mute"
                                    title={`Rated ${check.rating} last class`}
                                  >
                                    <span
                                      className={`tl-legend-dot tl-legend-dot-${check.rating}`}
                                      aria-hidden="true"
                                    />
                                    was {check.rating}
                                  </span>
                                  <TrafficLightControl
                                    value={current}
                                    onChange={(rating) => rateCarryover(check, rating)}
                                    label={`Re-rate ${check.label}`}
                                  />
                                </div>
                              </div>
                            </SwipeRow>
                          </motion.li>
                        )
                      })}
                    </ul>
                  </>
                ) : null}

                {carryoverDiagnostics.length > 0 ? (
                  <div className="mt-2.5 rounded-xl border border-[color-mix(in_srgb,var(--amber)_30%,var(--line))] bg-[var(--chip-bg)] px-2.5 py-2">
                    <p className="flex items-center gap-1.5 text-[11.5px] font-medium text-ink-soft">
                      <Flag size={11} aria-hidden="true" />
                      Flagged diagnostic checks from last class
                    </p>
                    <ul className="mt-1.5 flex flex-wrap gap-1.5">
                      {carryoverDiagnostics.map(({ check, subskill }) => (
                        <li
                          key={check.id}
                          className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-input px-2 py-1 text-[11px] text-ink-soft"
                        >
                          <span
                            className="skill-chip shrink-0"
                            data-skill={subskill.skill}
                            style={skillStyle(subskill.skill)}
                          >
                            <SkillIcon skill={subskill.skill} size={10} />
                            {subskill.skill}
                          </span>
                          <span className="min-w-0 truncate" title={check.labelEn}>
                            {check.labelEn}
                          </span>
                          <span className="chip shrink-0 px-1.5 py-0 text-[9.5px]">
                            {REPORT_COPY.en.focusLabels[check.cambridgeFocus]}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              addDiagnosticReflection(`• ${check.labelEn}`, {
                                kind: 'diagnostic',
                                id: check.id,
                              })
                            }
                            aria-label={`Add ${check.labelEn} to reflection`}
                            title="Add to reflection notes"
                            className="shrink-0 rounded-full p-0.5 text-ink-mute transition-colors hover:text-sage-strong"
                          >
                            <Plus size={11} aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {pendingHomeworkItems.length > 0 ? (
                  <div className="mt-2.5 rounded-xl border border-amber/30 bg-amber-soft/35 px-2.5 py-2">
                    <p className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-medium text-ink">
                      <NotebookPen size={12} aria-hidden="true" />
                      Pending homework · tap status to cycle
                      <span lang="my" className="font-myanmar my-safe text-[10px] font-normal text-ink-mute">
                        {MY_COPY.swipe.hint}
                      </span>
                    </p>
                    <ul className="mt-1.5 grid gap-1.5">
                      {pendingHomeworkItems.slice(0, 5).map((record) => {
                        const status = effectiveHomeworkStatus(record, today)
                        const next = nextHomeworkStatus(status)
                        return (
                          <li key={record.id} className="rounded-lg">
                            <SwipeRow
                              onSwipeRight={() => handleHomeworkCycle(record)}
                              onSwipeLeft={() => handleDeleteHomework(record)}
                              swipeRightLabel={`Mark ${next}`}
                              swipeRightLabelMy={MY_COPY.swipe.cycleStatus}
                              swipeRightHint={MY_COPY.swipe.advanceHint}
                              swipeLeftLabel="Delete"
                              swipeLeftLabelMy={MY_COPY.swipe.delete}
                              swipeLeftHint={MY_COPY.swipe.deleteHint}
                              className="rounded-lg border border-line"
                              foregroundClassName="bg-input px-2.5 py-1.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                  <p className="flex flex-wrap items-center gap-1.5 text-[12px] font-medium text-ink">
                                    <span className="min-w-0 truncate">{record.title}</span>
                                    <span className="hw-pill" data-status={status}>
                                      {status}
                                    </span>
                                    {record.pinnedForNextClass ? (
                                      <span className="chip gap-1 px-1.5 py-0.5 text-[10px]">
                                        <Pin size={9} aria-hidden="true" />
                                        Next class
                                      </span>
                                    ) : null}
                                  </p>
                                  <p className="mt-0.5 text-[10.5px] text-ink-mute">
                                    Due {formatDate(record.dueDate)}
                                    {record.linkedSkill ? ` · ${record.linkedSkill}` : ''}
                                    {record.scoreOrGrade ? ` · ${record.scoreOrGrade}` : ''}
                                  </p>
                                </div>
                                <div className="flex shrink-0 items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => void handleHomeworkCycle(record)}
                                    title={`Mark ${next}`}
                                    className="btn btn-soft px-2 py-1 text-[10.5px]"
                                  >
                                    <RotateCcw size={10} aria-hidden="true" />
                                    {next}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void toggleHomeworkPin(record)}
                                    aria-pressed={record.pinnedForNextClass === true}
                                    aria-label={`${record.pinnedForNextClass ? 'Unpin' : 'Pin'} ${record.title} for next class`}
                                    title={
                                      record.pinnedForNextClass
                                        ? 'Unpin from next class'
                                        : 'Pin to next class'
                                    }
                                    className={classNames(
                                      'inline-flex h-7 w-7 items-center justify-center rounded-full border transition-colors',
                                      record.pinnedForNextClass
                                        ? 'border-amber/50 bg-amber-soft text-amber'
                                        : 'border-line bg-glass text-ink-mute hover:text-ink',
                                    )}
                                  >
                                    <Pin size={11} aria-hidden="true" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteHomework(record)}
                                    title="Delete homework"
                                    aria-label={`Delete ${record.title}`}
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-line bg-glass text-ink-mute transition-colors hover:border-danger/50 hover:text-danger"
                                  >
                                    <Trash2 size={11} aria-hidden="true" />
                                  </button>
                                </div>
                              </div>
                            </SwipeRow>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                ) : null}
              </motion.section>
            ) : null}

            <div className="flex flex-col gap-3 rounded-2xl border border-line bg-input p-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[13px] font-medium text-ink">What are you logging?</p>
                <p className="text-[11.5px] leading-snug text-ink-mute">
                  {mode === 'individual'
                    ? 'One learner and their assessed skills.'
                    : 'A group or class register — attendance plus an optional shared checklist.'}
                </p>
              </div>
              <SegmentedControl<LogMode>
                layoutId="log-session-mode"
                label="Session type"
                className="self-start sm:self-auto"
                value={mode}
                onChange={switchMode}
                options={[
                  {
                    id: 'individual',
                    label: (
                      <>
                        <NotebookPen size={13} aria-hidden="true" />
                        Individual
                      </>
                    ),
                    disabled: isEditing,
                  },
                  {
                    id: 'class',
                    label: (
                      <>
                        <Users size={13} aria-hidden="true" />
                        Group / class
                      </>
                    ),
                    disabled: isEditing,
                  },
                ]}
              />
            </div>

            {mode === 'individual' ? (
              <>
                <Field label="Student" htmlFor="session-student" error={errors.student}>
                  <select
                    id="session-student"
                    value={selectedStudent ? studentId : ''}
                    onChange={(event) => handleStudentChange(event.target.value)}
                    className="field"
                    disabled={isEditing}
                    aria-invalid={errors.student ? 'true' : undefined}
                  >
                    <option value="" disabled>
                      Select a student…
                    </option>
                    {sortedStudents.map((student) => {
                      const school = schoolById.get(student.schoolId)
                      return (
                        <option key={student.id} value={student.id}>
                          {student.name}
                          {student.nameMy ? ` (${student.nameMy})` : ''} · {school?.name ?? 'No group'} ·{' '}
                          {student.level} ·{' '}
                          {resolveSchoolTag(effectiveStudentSource(student, school), schoolTags).label}
                        </option>
                      )
                    })}
                  </select>
                </Field>

                {!isEditing && lastSession ? (
                  <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-input px-3.5 py-2.5">
                    <button
                      type="button"
                      onClick={duplicateLastSetup}
                      className="btn btn-soft px-3 py-1.5 text-[12px]"
                    >
                      <RotateCcw size={13} aria-hidden="true" />
                      Duplicate last setup
                    </button>
                    <span className="text-[11.5px] leading-snug text-ink-mute">
                      {duplicateNote ??
                        `Reuses duration, skills, task and checks from the last session (${formatRelativeDate(lastSession.date)}).`}
                    </span>
                  </div>
                ) : null}

                {!isEditing && lastSession && selectedStudent && presentOrLate ? (
                  <motion.section
                    layout={motionEnabled}
                    aria-label="Since last session"
                    initial={motionEnabled ? { opacity: 0, y: 8 } : false}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: motionEnabled ? 0.2 : 0, ease: 'easeOut' }}
                    className="rounded-2xl border border-line bg-input px-3.5 py-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="eyebrow">Since last session</p>
                      <span className="text-[10.5px] text-ink-mute">
                        {formatRelativeDate(lastSession.date)} ·{' '}
                        {lastSession.lessonTopic || lastSession.task || 'Session'}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span className="chip px-2.5 py-1 text-[11px]">
                        Last readiness{' '}
                        {previousBand === null ? 'attendance only' : previousBand.label}
                      </span>
                      {overallBand ? (
                        <span className="chip px-2.5 py-1 text-[11px] font-medium">
                          Now <span className={`band ${BAND_CLASS[overallBand.key]}`}>{overallBand.label}</span>
                        </span>
                      ) : null}
                      {selectedChecks.length > 0 && previousCounts ? (
                        <>
                          <span className="chip gap-1 px-2.5 py-1 text-[11px]">
                            <span
                              className="tl-legend-dot tl-legend-dot-green"
                              aria-hidden="true"
                            />
                            Green {previousCounts.green} → {lightCounts.green}
                          </span>
                          <span className="chip gap-1 px-2.5 py-1 text-[11px]">
                            <span
                              className="tl-legend-dot tl-legend-dot-yellow"
                              aria-hidden="true"
                            />
                            Yellow {previousCounts.yellow} → {lightCounts.yellow}
                          </span>
                          <span className="chip gap-1 px-2.5 py-1 text-[11px]">
                            <span
                              className="tl-legend-dot tl-legend-dot-red"
                              aria-hidden="true"
                            />
                            Red {previousCounts.red} → {lightCounts.red}
                          </span>
                        </>
                      ) : (
                        <span className="text-[11px] leading-snug text-ink-mute">
                          Rate a sub-skill below to compare against this baseline.
                        </span>
                      )}
                    </div>
                  </motion.section>
                ) : null}

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <Field label="Date" htmlFor="session-date" error={errors.date}>
                    <input
                      id="session-date"
                      type="date"
                      value={date}
                      max={today}
                      onChange={(event) => {
                        setDate(event.target.value)
                        if (errors.date) setErrors((current) => ({ ...current, date: undefined }))
                      }}
                      className="field"
                      aria-invalid={errors.date ? 'true' : undefined}
                    />
                  </Field>

                  <Field label="Duration" htmlFor="session-duration" hint="minutes" error={errors.duration}>
                    <div className="relative">
                      <input
                        id="session-duration"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={180}
                        step={1}
                        value={duration}
                        onChange={(event) => {
                          setDuration(event.target.value)
                          if (errors.duration) {
                            setErrors((current) => ({ ...current, duration: undefined }))
                          }
                        }}
                        className="field pr-11 tabular-nums"
                        placeholder="90"
                        aria-invalid={errors.duration ? 'true' : undefined}
                      />
                      <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-ink-mute">
                        min
                      </span>
                    </div>
                  </Field>

                  <div>
                    <p className="text-[13px] font-medium text-ink-soft">English level</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-input px-3 py-2">
                      <LevelBadge level={effectiveLevel} />
                      <span className="min-w-0 flex-1 truncate text-[11px] text-ink-mute">
                        From {selectedStudent ? 'profile' : 'learner'}
                      </span>
                      {selectedStudent ? (
                        <Link
                          to={`/students/${selectedStudent.id}?edit=profile`}
                          className="text-[11.5px] font-medium text-sage-strong hover:underline"
                        >
                          Edit profile
                        </Link>
                      ) : null}
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-ink-mute">
                      Inherited from the student profile · checklist guidance follows it automatically.
                    </p>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)]">
                  <Field label="Group / class" htmlFor="session-school" error={errors.school}>
                    {schools.length === 0 ? (
                      <p className="rounded-2xl border border-line bg-sage-soft px-4 py-3 text-[12.5px] text-ink-soft">
                        No groups yet.{' '}
                        <Link to="/settings#groups" className="font-medium text-sage-strong underline">
                          Add a group in Settings
                        </Link>{' '}
                        first.
                      </p>
                    ) : (
                      <select
                        id="session-school"
                        value={classSchoolId}
                        onChange={(event) => handleClassSchoolChange(event.target.value)}
                        className="field"
                        aria-invalid={errors.school ? 'true' : undefined}
                      >
                        <option value="" disabled>
                          Select a group…
                        </option>
                        {schools.map((school) => {
                          const count = students.filter((student) => student.schoolId === school.id).length
                          return (
                            <option key={school.id} value={school.id}>
                              {school.name} · {count} student{count === 1 ? '' : 's'}
                              {school.schedule ? ` · ${school.schedule}` : ''}
                            </option>
                          )
                        })}
                      </select>
                    )}
                  </Field>

                  <Field label="Date" htmlFor="class-date" error={errors.date}>
                    <input
                      id="class-date"
                      type="date"
                      value={date}
                      max={today}
                      onChange={(event) => {
                        setDate(event.target.value)
                        if (errors.date) setErrors((current) => ({ ...current, date: undefined }))
                      }}
                      className="field"
                      aria-invalid={errors.date ? 'true' : undefined}
                    />
                  </Field>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Duration" htmlFor="class-duration" hint="minutes" error={errors.duration}>
                    <div className="relative">
                      <input
                        id="class-duration"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={180}
                        step={1}
                        value={duration}
                        onChange={(event) => {
                          setDuration(event.target.value)
                          if (errors.duration) {
                            setErrors((current) => ({ ...current, duration: undefined }))
                          }
                        }}
                        className="field pr-11 tabular-nums"
                        placeholder="90"
                        aria-invalid={errors.duration ? 'true' : undefined}
                      />
                      <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-ink-mute">
                        min
                      </span>
                    </div>
                  </Field>

                  <Field label="English level" htmlFor="class-level" hint="From group profile">
                    <div
                      id="class-level"
                      className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-input px-3 py-2"
                    >
                      <LevelBadge level={effectiveLevel} />
                      <span className="text-[11px] text-ink-mute">Inherited from group</span>
                    </div>
                  </Field>

                  <Field label="School tag" htmlFor="class-source" hint={sourceHint(source, schoolTags)}>
                    <select
                      id="class-source"
                      value={source}
                      onChange={(event) => setSource(event.target.value as ClassSource)}
                      className="field"
                    >
                      {!schoolTags.some((tag) => tag.id === source) ? (
                        <option value={source}>{selectedTag.emoji} {selectedTag.label}</option>
                      ) : null}
                      {schoolTags.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.emoji} {option.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>

                {classSchool ? (
                  <div className="rounded-2xl border border-line bg-input p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-[13px] font-medium text-ink">Class attendance</p>
                        <p className="text-[11.5px] leading-snug text-ink-mute">
                          {classSchool.schedule ? `${classSchool.schedule} · ` : ''}
                          {classSchool.timezone ? `${classSchool.timezone} · ` : ''}
                          Present &amp; late students receive the shared checklist; excused &amp;
                          absent are saved as attendance-only.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {ATTENDANCE_STATUSES.map((status) => (
                          <span key={status} className="att-pill" data-status={status}>
                            <span className="att-dot" aria-hidden="true" />
                            <span className="font-semibold tabular-nums">
                              {classAttendanceCounts[status]}
                            </span>
                          </span>
                        ))}
                      </div>
                    </div>

                    {classStudents.length > 0 ? (
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => bulkSetClassAttendance('present')}
                          className="btn btn-soft px-2.5 py-1 text-[11px]"
                        >
                          <CheckCheck size={12} aria-hidden="true" />
                          Mark all present
                        </button>
                        <button
                          type="button"
                          onClick={() => bulkSetClassAttendance('absent')}
                          className="btn btn-soft px-2.5 py-1 text-[11px]"
                        >
                          Mark all absent
                        </button>
                        <span className="text-[10.5px] text-ink-mute">
                          quick-fill · adjust individual rows below
                        </span>
                      </div>
                    ) : null}

                    {classStudents.length === 0 ? (
                      <p className="mt-3 rounded-xl border border-dashed border-line px-3 py-3 text-[12.5px] text-ink-soft">
                        This group has no students yet. Add students to {classSchool.name} from the
                        dashboard first.
                      </p>
                    ) : (
                      <ul className="mt-3 space-y-2">
                        {classStudents.map((student) => (
                          <li
                            key={student.id}
                            className="flex flex-col gap-2.5 rounded-2xl border border-line bg-[var(--chip-bg)] px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <Avatar name={student.name} size="sm" />
                              <div className="min-w-0">
                                <p className="truncate text-[13px] font-medium text-ink">
                                  {student.name}
                                </p>
                                <p className="truncate text-[11px] text-ink-mute">
                                  {student.nameMy ? `${student.nameMy} · ` : ''}
                                  {student.level}
                                </p>
                              </div>
                            </div>
                            <AttendanceSelector
                              value={classAttendance[student.id] ?? 'present'}
                              onChange={(next) => setStudentAttendance(student.id, next)}
                              label={`Attendance for ${student.name}`}
                            />
                          </li>
                        ))}
                      </ul>
                    )}
                    {errors.classStudents ? (
                      <p className="mt-2 text-xs text-danger" role="alert">
                        {errors.classStudents}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </>
            )}

            <section
              aria-label={FEATURE_COPY.en.exam.examSession}
              className="rounded-2xl border border-line bg-input px-3.5 py-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-1.5 text-[12.5px] font-medium text-ink">
                    <GraduationCap size={14} className="text-[var(--warm)]" aria-hidden="true" />
                    {FEATURE_COPY.en.exam.examSession}
                    <span
                      lang="my"
                      className="font-myanmar my-safe text-[11px] font-normal text-ink-mute"
                    >
                      {MY_COPY.features.exam.examSession}
                    </span>
                  </p>
                  <p className="mt-0.5 text-[11.5px] leading-snug text-ink-mute">
                    {FEATURE_COPY.en.exam.examSessionHint}
                  </p>
                </div>
                <button
                  type="button"
                  aria-pressed={isExam}
                  onClick={() => {
                    setIsExam((current) => {
                      if (current) setExamTitle('')
                      return !current
                    })
                    chime('check')
                  }}
                  className={classNames(
                    'rounded-full border px-2.5 py-1 text-[11px] font-medium transition-[transform,border-color,background-color] duration-150 active:scale-[0.97]',
                    isExam
                      ? 'border-sage-strong/50 bg-sage-soft text-sage-strong'
                      : 'border-line bg-glass text-ink-soft hover:border-line-strong hover:text-ink',
                  )}
                >
                  {isExam ? '✓ ' : '+ '}
                  {FEATURE_COPY.en.exam.examSession}
                </button>
              </div>
              {isExam ? (
                <div className="mt-3 space-y-3">
                  {sayarCheckSignedIn &&
                  mode === 'individual' &&
                  selectedStudent ? (
                    <SayarCheckExamLinkCard
                      assignment={linkedExamAssignment}
                      ready={sayarCheckTestsReady && examAssignmentsReady}
                      loadError={examAssignmentsError}
                      shareUrl={
                        linkedExamAssignment
                          ? buildExamShareUrl(
                              sayarCheck.baseUrl,
                              linkedExamAssignment.shareCode,
                              linkedExamAssignment.studentCode ||
                                selectedStudent.studentCode ||
                                '',
                              linkedExamAssignment.id,
                            )
                          : ''
                      }
                      onCreateNew={createNewExam}
                      onEdit={editLinkedExam}
                      onLink={linkExistingExam}
                      onCheck={checkLinkedExam}
                      onUnlink={unlinkExam}
                    />
                  ) : null}
                  <Field
                    label={FEATURE_COPY.en.exam.examTitleLabel}
                    htmlFor="session-exam-title"
                    hint="Optional"
                  >
                    <input
                      id="session-exam-title"
                      value={examTitle}
                      maxLength={160}
                      onChange={(event) => setExamTitle(event.target.value)}
                      className="field"
                      placeholder={FEATURE_COPY.en.exam.examTitlePlaceholder}
                      autoComplete="off"
                    />
                  </Field>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Field label="Score" htmlFor="session-exam-score">
                      <input
                        id="session-exam-score"
                        type="number"
                        step="any"
                        value={examScore}
                        onChange={(event) => {
                          const val = event.target.value
                          setExamScore(val)
                          const s = Number(val)
                          const m = Number(examMaxScore)
                          if (val.trim() !== '' && Number.isFinite(s) && Number.isFinite(m) && m > 0) {
                            setExamPercentage(String(Math.round((s / m) * 100)))
                          }
                        }}
                        className="field"
                        placeholder="e.g. 42"
                      />
                    </Field>
                    <Field label="Out of" htmlFor="session-exam-max">
                      <input
                        id="session-exam-max"
                        type="number"
                        step="any"
                        value={examMaxScore}
                        onChange={(event) => {
                          const val = event.target.value
                          setExamMaxScore(val)
                          const s = Number(examScore)
                          const m = Number(val)
                          if (examScore.trim() !== '' && Number.isFinite(s) && Number.isFinite(m) && m > 0) {
                            setExamPercentage(String(Math.round((s / m) * 100)))
                          }
                        }}
                        className="field"
                        placeholder="e.g. 50"
                      />
                    </Field>
                    <Field label="Percentage (%)" htmlFor="session-exam-pct">
                      <div className="flex items-center gap-2">
                        <input
                          id="session-exam-pct"
                          type="number"
                          min={0}
                          max={100}
                          value={examPercentage}
                          onChange={(event) => setExamPercentage(event.target.value)}
                          className="field"
                          placeholder="e.g. 84"
                        />
                        {examPercentage.trim() !== '' && Number.isFinite(Number(examPercentage)) ? (
                          (() => {
                            const pct = Math.max(0, Math.min(100, Math.round(Number(examPercentage))))
                            const band = getScoreBand(pct)
                            return (
                              <span
                                className={classNames(
                                  'shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium capitalize',
                                  BAND_CLASS[band.key],
                                )}
                              >
                                {band.label}
                              </span>
                            )
                          })()
                        ) : null}
                      </div>
                    </Field>
                  </div>
                  <Field label="Feedback" htmlFor="session-exam-feedback" hint="Optional">
                    <textarea
                      id="session-exam-feedback"
                      rows={2}
                      value={examFeedback}
                      onChange={(event) => setExamFeedback(event.target.value)}
                      className="field"
                      placeholder="Overall exam feedback for the student…"
                    />
                  </Field>
                  <Field label="Error notes" htmlFor="session-exam-errors" hint="Optional">
                    <textarea
                      id="session-exam-errors"
                      rows={2}
                      value={examErrorNotes}
                      onChange={(event) => setExamErrorNotes(event.target.value)}
                      className="field"
                      placeholder="Common mistakes or areas to revisit…"
                    />
                  </Field>
                  <Field label="Exam link" htmlFor="session-exam-link" hint="Optional">
                    <div className="flex items-center gap-2">
                      <input
                        id="session-exam-link"
                        type="url"
                        value={examLink}
                        onChange={(event) => setExamLink(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key !== 'Enter') return
                          event.preventDefault()
                          event.stopPropagation()
                        }}
                        className="field"
                        placeholder="https://…"
                        autoComplete="off"
                      />
                      {normalizeSafeUrl(examLink) ? (
                        <a
                          href={normalizeSafeUrl(examLink)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-soft shrink-0 px-3 py-2 text-[12px]"
                        >
                          <ExternalLink size={13} aria-hidden="true" />
                          Open
                        </a>
                      ) : null}
                    </div>
                  </Field>
                </div>
              ) : null}
            </section>

            {/* Normal session body: Lesson topics -> Task or activity -> Vocabulary taught -> Slides link */}
            {!isExam ? (
            <div className="space-y-4">
              <TopicBlocksEditor
                blocks={topicBlocks}
                onChange={handleTopicBlocksChange}
                defaultSkill={selectedSkills[0]}
                defaultCefr={effectiveLevel}
              />

              <Field label="Task or activity" htmlFor="session-task" hint="Optional">
                <input
                  id="session-task"
                  value={task}
                  onChange={(event) => setTask(event.target.value)}
                  className="field"
                  placeholder={`e.g. ${SKILL_META[selectedSkills[0] ?? 'Speaking'].example}`}
                  autoComplete="off"
                />
              </Field>

              <VocabularyComposer
                items={vocabulary}
                onChange={setVocabulary}
                studentIds={
                  mode === 'class'
                    ? classStudents.map((member) => member.id)
                    : studentId
                      ? [studentId]
                      : []
                }
              />

              <Field label="PowerPoint / Slides link" htmlFor="session-slides-link" hint="Optional">
                <div className="flex items-center gap-2">
                  <input
                    id="session-slides-link"
                    type="url"
                    value={slidesLink}
                    onChange={(event) => setSlidesLink(event.target.value)}
                    className="field"
                    placeholder="https://…"
                    autoComplete="off"
                  />
                  {normalizeSafeUrl(slidesLink) ? (
                    <a
                      href={normalizeSafeUrl(slidesLink)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-soft shrink-0 px-3 py-2 text-[12px]"
                    >
                      <ExternalLink size={13} aria-hidden="true" />
                      Open
                    </a>
                  ) : null}
                </div>
              </Field>
            </div>
            ) : null}

            {mode === 'individual' ? (
              <div className="rounded-2xl border border-line bg-input p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[13px] font-medium text-ink">Attendance</p>
                    <p className="text-[11.5px] leading-snug text-ink-mute">
                      {ATTENDANCE_META[attendance].hint}
                    </p>
                  </div>
                  <AttendanceSelector
                    value={attendance}
                    onChange={(next) => {
                      setAttendance(next)
                      setErrors((current) => ({ ...current, skills: undefined, checks: undefined }))
                      chime('check')
                    }}
                  />
                </div>
                {!presentOrLate ? (
                  <p className="mt-3 rounded-xl border border-dashed border-line px-3 py-2.5 text-[12px] leading-relaxed text-ink-soft">
                    This will be saved as an <span className="font-medium text-ink">attendance-only</span>{' '}
                    record: no checklist is required, and it is excluded from readiness trends.
                    Switch to Present or Late to open the assessment checklist.
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="rounded-2xl border border-line bg-sage-soft px-4 py-3 text-[12px] leading-relaxed text-ink-soft">
                <span className="font-medium text-ink">Class register:</span> every student in the
                group gets one entry. If you rate the shared checklist below, each Present or Late
                student receives that scored assessment; otherwise the register is saved as
                attendance-only for everyone.
              </p>
            )}

            {(mode === 'individual' ? presentOrLate : true) ? (
              <>
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                    <span className="text-[13px] font-medium text-ink-soft" id="session-skills-label">
                      {mode === 'class'
                        ? 'Tier 1 · Shared checklist skills (optional)'
                        : 'Tier 1 · Skills assessed in this session'}
                    </span>
                    <span className="text-[11px] text-ink-mute">
                      {selectedSkillLabels.length > 0
                        ? `${selectedSkillLabels.length} skill${selectedSkillLabels.length === 1 ? '' : 's'} · ${selectedSubskills.length} sub-skill${selectedSubskills.length === 1 ? '' : 's'} selected · ${selectedChecks.length} rated`
                        : 'Choose one or more'}
                    </span>
                  </div>
                  <div
                    role="group"
                    aria-labelledby="session-skills-label"
                    className="grid grid-cols-2 gap-2 sm:grid-cols-3"
                  >
                    {SKILLS.map((item) => {
                      const active = selectedSkills.includes(item)
                      return (
                        <button
                          key={item}
                          type="button"
                          aria-pressed={active}
                          data-skill={item}
                          style={skillStyle(item)}
                          onClick={() => toggleSkill(item)}
                          className="skill-pick"
                        >
                          <SkillIcon skill={item} size={16} />
                          {item}
                        </button>
                      )
                    })}
                  </div>
                  <p className="text-[11.5px] leading-snug text-ink-mute">
                    {mode === 'class'
                      ? `Pre-selected from ${classSchool?.name ?? 'the group'}’s focus skills. Rated checks are shared by Present & Late students.`
                      : `Pre-selected from ${selectedStudent ? `${selectedStudent.name.split(' ')[0]}’s` : 'the learner’s'} focus skills. Toggle any subset for this one entry — no duplicate sessions needed.`}
                  </p>
                  {errors.skills ? (
                    <p className="text-xs leading-snug text-danger" role="alert">
                      {errors.skills}
                    </p>
                  ) : null}
                </div>

                {activePresets.length > 0 ? (
                  <div className="rounded-2xl border border-line bg-input px-3.5 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <p className="flex items-center gap-1.5 text-[12.5px] font-medium text-ink">
                        <ListChecks size={14} className="text-sage-strong" aria-hidden="true" />
                        {mode === 'class'
                          ? `${classSchool?.name ?? 'Group'} presets`
                          : `${selectedSchool?.name ?? 'Group'} presets`}
                      </p>
                      <span className="text-[11px] text-ink-mute">
                        One tap adds the mini-checklist
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {activePresets.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => applyPreset(preset)}
                          title={preset.items.join(' · ')}
                          className="skill-chip cursor-pointer transition-[filter,transform] hover:brightness-95 active:translate-y-px"
                          data-skill={preset.skill}
                          style={skillStyle(preset.skill)}
                        >
                          <SkillIcon skill={preset.skill} size={12} />
                          {preset.name}
                          <span className="text-[10px] font-semibold opacity-70">
                            {preset.items.length}
                          </span>
                        </button>
                      ))}
                    </div>
                    {presetNote ? (
                      <p role="status" className="mt-2 text-[11.5px] leading-snug text-ink-soft">
                        {presetNote}
                      </p>
                    ) : null}
                  </div>
                ) : null}

                {selectedSkillLabels.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-[12.5px] leading-relaxed text-ink-soft">
                    {mode === 'class'
                      ? 'Select at least one skill above to open the shared traffic-light checklist. You can still save the attendance register without one.'
                      : 'Select at least one skill above to open its traffic-light checklist.'}
                  </p>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="eyebrow">
                        {mode === 'class'
                          ? 'Tier 2 & 3 · Shared sub-skill checklist'
                          : 'Tier 2 & 3 · Sub-skill checklists'}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {yellowChecks.length > 0 ? (
                          <button
                            type="button"
                            onClick={promoteYellowToGreen}
                            title="Quick-fill: promote every yellow checked sub-skill to green"
                            className="btn btn-soft px-2.5 py-1 text-[11px]"
                          >
                            <CheckCheck size={12} aria-hidden="true" />
                            Promote yellow → green ({yellowChecks.length})
                          </button>
                        ) : null}
                        <TrafficLightLegend />
                      </div>
                    </div>
                    {cautionChecks.length > 0 ? (
                      <div className="rounded-2xl border border-line bg-input px-3 py-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="flex items-center gap-1.5 text-[11.5px] font-medium text-ink-soft">
                            <Pin size={12} aria-hidden="true" />
                            Pin to next class
                          </p>
                          <span className="text-[10.5px] text-ink-mute">
                            Saved with this session as next-class prompts
                          </span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {cautionChecks.map((check) => {
                            const pinned = pinnedChecks.some(
                              (item) => pinKeyFor(item) === pinKeyFor(check),
                            )
                            return (
                              <button
                                key={`pin-${check.skill}-${check.id}`}
                                type="button"
                                aria-pressed={pinned}
                                onClick={() => togglePinnedCheck(check)}
                                title={pinned ? 'Unpin from next class' : 'Pin to next class'}
                                className={classNames(
                                  'rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors',
                                  pinned
                                    ? 'border-sage-strong/50 bg-sage-soft text-sage-strong'
                                    : 'border-line bg-glass text-ink-soft hover:border-line-strong hover:text-ink',
                                )}
                              >
                                {pinned ? '📌 ' : '+ '}
                                {check.label}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    ) : null}
                    {selectedSkillLabels.map((skill) => {
                      const guide = SKILL_TEACHING_GUIDES[skill]
                      const noteValue = skillNotes[skill] ?? ''
                      return (
                        <div key={skill} className="space-y-2.5">
                          <SkillChecklistSection
                            skill={skill}
                            band={effectiveBand}
                            items={drafts[skill]}
                            percentage={skillPercentages[skill] ?? null}
                            onChange={(update) => updateSkillDraft(skill, update)}
                            onReset={() => resetSkillDraft(skill)}
                            checkedDiagnosticIds={checkedDiagnosticIds}
                            flaggedDiagnosticIds={flaggedDiagnosticIds}
                            onToggleDiagnosticCheck={toggleDiagnosticCheck}
                            onToggleDiagnosticFlag={toggleDiagnosticFlag}
                            onAddReflection={addDiagnosticReflection}
                            customDiagnostics={customDiagnostics}
                            onAddCustomDiagnostic={addCustomDiagnostic}
                            onUpdateCustomDiagnostic={updateCustomDiagnostic}
                            onDeleteCustomDiagnostic={deleteCustomDiagnostic}
                          />
                          {mode === 'individual' ? (
                            <div
                              className="rounded-2xl border border-line bg-input px-3.5 py-3"
                              data-skill={skill}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <label
                                  htmlFor={`skill-note-${skill}`}
                                  className="flex items-center gap-1.5 text-[12px] font-semibold text-ink"
                                >
                                  <NotebookPen size={13} aria-hidden="true" />
                                  {skill} quick note
                                </label>
                                <span className="text-[10.5px] text-ink-mute">
                                  Tap a cue chip or type your own
                                </span>
                              </div>
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {guide.quickNotes.map((chip) => {
                                  const active = noteValue.toLowerCase().includes(chip.toLowerCase())
                                  return (
                                    <button
                                      key={chip}
                                      type="button"
                                      aria-pressed={active}
                                      onClick={() => toggleSkillNoteChip(skill, chip)}
                                      className={classNames(
                                        'rounded-full border px-2.5 py-1 text-[11px] font-medium transition-[transform,border-color,background-color] duration-150 active:scale-[0.97]',
                                        active
                                          ? 'border-sage-strong/50 bg-sage-soft text-sage-strong'
                                          : 'border-line bg-glass text-ink-soft hover:border-line-strong hover:text-ink',
                                      )}
                                    >
                                      {active ? '✓ ' : '+ '}
                                      {chip}
                                    </button>
                                  )
                                })}
                              </div>
                              <input
                                id={`skill-note-${skill}`}
                                value={noteValue}
                                onChange={(event) => setSkillNote(skill, event.target.value)}
                                placeholder={`e.g. ${guide.quickNotes[0]}`}
                                className="field mt-2"
                                autoComplete="off"
                              />
                            </div>
                          ) : null}
                        </div>
                      )
                    })}
                    {errors.checks ? (
                      <p role="alert" className="form-alert">
                        {errors.checks}
                      </p>
                    ) : null}
                  </div>
                )}
              </>
            ) : null}

            {(mode === 'individual' ? presentOrLate : true) ? (
              <ConfidencePulse
                value={pulseDraft}
                onChange={(next) => {
                  setPulseDraft(next)
                  setHelperNote(null)
                }}
              />
            ) : null}

            {helperNote ? (
              <p role="status" className="text-[11.5px] leading-snug text-ink-soft">
                {helperNote}
              </p>
            ) : null}

            {!isEditing && mode === 'individual' && selectedStudent && suggestion ? (
              <div className="rounded-2xl border border-sage-strong/30 bg-sage-soft/35 px-3.5 py-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="detail-label flex items-center gap-1.5">
                      <Lightbulb size={12} aria-hidden="true" />
                      Suggested next topic
                      {suggestion.review ? (
                        <span className="chip px-2 py-0.5 text-[10px] font-normal">review</span>
                      ) : null}
                    </p>
                    <p className="mt-1 text-[13px] font-medium leading-snug text-ink">
                      {suggestion.topic}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSuggestionWhy((value) => !value)}
                      aria-expanded={suggestionWhy}
                      className="btn btn-ghost px-2.5 py-1 text-[11px]"
                    >
                      {suggestionWhy ? 'Hide why' : 'Why this?'}
                    </button>
                    <button
                      type="button"
                      onClick={applySuggestedTopic}
                      disabled={nextLessonTopic.trim() === suggestion.topic}
                      className="btn btn-primary px-2.5 py-1 text-[11px]"
                    >
                      {nextLessonTopic.trim() === suggestion.topic ? (
                        <Check size={12} aria-hidden="true" />
                      ) : (
                        <Plus size={12} aria-hidden="true" />
                      )}
                      {nextLessonTopic.trim() === suggestion.topic
                        ? 'Applied'
                        : 'Apply suggested topic'}
                    </button>
                  </div>
                </div>
                {suggestionWhy ? (
                  <div className="mt-2 rounded-xl border border-line bg-input px-3 py-2.5 text-[11.5px] leading-relaxed text-ink-soft">
                    <p>{suggestion.reason}</p>
                    {suggestion.signals.length > 0 ? (
                      <ul className="mt-1.5 space-y-0.5 text-[11px] text-ink-mute">
                        {suggestion.signals.slice(0, 4).map((signal) => (
                          <li key={`${signal.kind}-${signal.label}`}>· {signal.label}</li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}

            {pinnedChecks.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="detail-label">Pinned for next class</span>
                {pinnedChecks.map((check) => (
                  <span key={`${check.skill}-${check.id}`} className="chip gap-1 px-2 py-0.5 text-[11px]">
                    <Pin size={10} aria-hidden="true" />
                    {check.label}
                    <button
                      type="button"
                      onClick={() => togglePinnedCheck(check)}
                      aria-label={`Unpin ${check.label}`}
                      className="rounded-full p-0.5 text-ink-mute hover:text-ink"
                    >
                      <X size={10} aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            ) : null}

            {/* Next lesson + homework + cue */}
            <div className="grid gap-4 sm:grid-cols-3">
              <Field
                label="Next lesson topic"
                htmlFor="session-next-topic"
                hint="Shown on cards & profile"
              >
                <input
                  id="session-next-topic"
                  value={nextLessonTopic}
                  onChange={(event) => setNextLessonTopic(event.target.value)}
                  className="field"
                  placeholder="e.g. Supporting opinions with examples"
                  autoComplete="off"
                />
              </Field>
              {!isExam ? (
                <Field label="Homework note" htmlFor="session-homework" hint="Optional">
                  <input
                    id="session-homework"
                    value={homeworkNote}
                    onChange={(event) => setHomeworkNote(event.target.value)}
                    className="field"
                    placeholder="e.g. Practise five past-tense questions."
                    autoComplete="off"
                  />
                </Field>
              ) : null}
              <Field label="Next class cue" htmlFor="session-next-cue" hint="Warm-up or reminder">
                <input
                  id="session-next-cue"
                  value={nextClassCue}
                  onChange={(event) => setNextClassCue(event.target.value)}
                  className="field"
                  placeholder="e.g. Warm-up: one-minute retell."
                  autoComplete="off"
                />
              </Field>
            </div>

            {mode === 'individual' && selectedStudent ? (
              <div ref={homeworkSectionRef}>
                <PreviousHomeworkFeedbackSection
                  rows={previousHomeworkFeedback}
                  onChange={(rows) => {
                    setPreviousHomeworkFeedback(rows)
                    setHomeworkSaved(false)
                    setHomeworkError(null)
                  }}
                  onSave={() => void handleSaveHomeworkFeedback()}
                  saving={homeworkSaving}
                  saved={homeworkSaved}
                  error={homeworkError}
                />
              </div>
            ) : null}

            <section
              aria-label={FEATURE_COPY.en.emotion.title}
              className="rounded-2xl border border-line bg-input p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="flex items-center gap-1.5 text-[13px] font-medium text-ink">
                    <Sparkles size={14} className="text-sage-strong" aria-hidden="true" />
                    {FEATURE_COPY.en.emotion.title}
                    <span
                      lang="my"
                      className="font-myanmar my-safe text-[11px] font-normal text-ink-mute"
                    >
                      {MY_COPY.features.emotion.title}
                    </span>
                  </p>
                  <p className="mt-0.5 text-[11.5px] leading-snug text-ink-mute">
                    {FEATURE_COPY.en.emotion.optional}
                  </p>
                </div>
                {emotion ? (
                  <button
                    type="button"
                    onClick={() => setEmotion(undefined)}
                    className="rounded-full border border-line bg-glass px-2 py-0.5 text-[10.5px] font-medium text-ink-mute transition-colors hover:text-ink"
                  >
                    {FEATURE_COPY.en.emotion.clear}
                  </button>
                ) : null}
              </div>
              <div
                role="group"
                aria-label={FEATURE_COPY.en.emotion.title}
                className="mt-2.5 flex flex-wrap gap-1.5"
              >
                {SESSION_EMOTIONS.map((value) => {
                  const active = emotion === value
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={active}
                      data-emotion={value}
                      onClick={() => toggleEmotion(value)}
                      className={classNames('vibe-chip', active && 'is-active')}
                    >
                      <span className="font-medium">{FEATURE_COPY.en.emotion.labels[value]}</span>
                      <span
                        lang="my"
                        className="font-myanmar my-safe text-[10.5px] opacity-80"
                      >
                        {MY_COPY.features.emotion.labels[value]}
                      </span>
                    </button>
                  )
                })}
              </div>
            </section>

            <div className="rounded-2xl border border-line bg-input px-3.5 py-3">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <p className="flex items-center gap-1.5 text-[12.5px] font-medium text-ink">
                  <Sparkles size={13} className="text-sage-strong" aria-hidden="true" />
                  Next-class cue bank
                </p>
                <span className="text-[10.5px] text-ink-mute">
                  Tap to apply · custom cues are remembered on save
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {availableCues.map((cue) => {
                  const active = nextClassCue.trim() === cue
                  return (
                    <button
                      key={cue}
                      type="button"
                      aria-pressed={active}
                      onClick={() => applyCueChip(cue)}
                      className={classNames(
                        'rounded-full border px-2.5 py-1 text-[11px] font-medium transition-[transform,border-color,background-color] duration-150 active:scale-[0.97]',
                        active
                          ? 'border-sage-strong/50 bg-sage-soft text-sage-strong'
                          : 'border-line bg-glass text-ink-soft hover:border-line-strong hover:text-ink',
                      )}
                    >
                      {active ? '✓ ' : '+ '}
                      {cue}
                    </button>
                  )
                })}
              </div>
            </div>

            <Field
              label="Teacher notes"
              htmlFor="session-notes"
              hint={
                <span className="inline-flex items-center gap-1">
                  <Languages size={11} aria-hidden="true" />
                  Optional · English or Burmese
                </span>
              }
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <SegmentedControl<LogReflectionMode>
                  layoutId="log-reflection-mode"
                  label="Reflection mode"
                  className="w-auto max-w-full"
                  value={reflectionMode}
                  onChange={setReflectionMode}
                  options={REFLECTION_MODES.map((option, index) => ({
                    id: option.id,
                    label: option.label,
                    title: `${option.hint} (Alt+${index + 1})`,
                    className: 'px-2.5 py-1 text-[11.5px]',
                  }))}
                />
                <span className="hidden text-[10.5px] text-ink-mute sm:inline">
                  Alt+1/2/3 · ⌘/Ctrl+Enter to save
                </span>
              </div>
              <p className="mb-2 text-[11px] leading-snug text-ink-mute">{reflectionMeta.hint}</p>
              <textarea
                id="session-notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                rows={3}
                className="field min-h-[88px] resize-y"
                placeholder={reflectionMeta.placeholder}
              />
              <div className="mt-2">
                <p className="detail-label">
                  Catch of the class · tap to add
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {CATCH_CHIPS.map((chip) => {
                    const active = notes.toLowerCase().includes(catchLine(chip).toLowerCase())
                    return (
                      <button
                        key={chip}
                        type="button"
                        aria-pressed={active}
                        onClick={() => appendCatch(chip)}
                        className={classNames(
                          'rounded-full border px-2.5 py-1 text-[11px] font-medium transition-[transform,border-color,background-color] duration-150 active:scale-[0.97]',
                          active
                            ? 'border-sage-strong/50 bg-sage-soft text-sage-strong'
                            : 'border-line bg-glass text-ink-soft hover:border-sage hover:text-sage-strong',
                        )}
                      >
                        {active ? '✓ ' : '+ '}
                        {chip}
                      </button>
                    )
                  })}
                </div>
              </div>
              <div className="mt-2">
                <p className="detail-label">
                  Reflection starters · tap to add
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {visibleReflectionTemplates.map((template) => (
                    <button
                      key={template}
                      type="button"
                      onClick={() => appendReflection(template)}
                      className="rounded-full border border-line bg-glass px-2.5 py-1 text-[11px] font-medium text-ink-soft transition-colors duration-150 hover:border-sage hover:text-sage-strong"
                    >
                      + {template}
                    </button>
                  ))}
                </div>
              </div>
            </Field>

            {/* Collapsible L1 error drawer — hidden by default */}
            <div className="rounded-2xl border border-line bg-input p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setFlagDrawerOpen((open) => !open)}
                  aria-expanded={flagDrawerOpen}
                  aria-controls="flag-error-drawer"
                  className="inline-flex items-center gap-2 rounded-full px-2 py-1 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-sage-soft hover:text-ink"
                >
                  <Flag size={14} aria-hidden="true" />
                  {flagDrawerOpen ? 'Hide error flags' : '+ Flag Error'}
                  {flaggedErrors.length > 0 ? (
                    <span className="chip px-1.5 py-0.5 text-[10.5px]">
                      {flaggedErrors.length} flagged
                    </span>
                  ) : null}
                  <ChevronDown
                    size={13}
                    aria-hidden="true"
                    className={classNames(
                      'transition-transform duration-200',
                      flagDrawerOpen && 'rotate-180',
                    )}
                  />
                </button>
                <span className="text-[11px] text-ink-mute">
                  Optional · L1 interference tags
                </span>
              </div>

              <AnimatePresence initial={false}>
                {flagDrawerOpen ? (
                  <motion.div
                    key="flag-drawer"
                    id="flag-error-drawer"
                    initial={motionEnabled ? { opacity: 0, height: 0 } : false}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={motionEnabled ? { opacity: 0, height: 0 } : { opacity: 0 }}
                    transition={{ duration: motionEnabled ? 0.2 : 0, ease: 'easeOut' }}
                    className="overflow-hidden"
                  >
                    <div className="mt-3 space-y-3">
                  <p className="text-[12px] leading-relaxed text-ink-mute">
                    Tap a tag to attach it to this session, or add your own wording. Error tags are
                    internal: they stay off student-facing reports unless you explicitly include them.
                  </p>
                  <div className="space-y-3">
                    {FLAG_ERROR_GROUPS.map((group) => (
                      <div key={group.id}>
                        <p className="text-[11px] font-semibold text-ink-soft">
                          {group.label}{' '}
                          <span className="font-normal text-ink-mute">
                            · {group.tags.length} tags
                          </span>
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {group.tags.map((tag) => {
                            const active = flaggedErrors.includes(tag)
                            return (
                              <button
                                key={tag}
                                type="button"
                                aria-pressed={active}
                                onClick={() => toggleFlag(tag)}
                                className={classNames('flag-tag', active && 'flag-tag-active')}
                              >
                                {tag}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <label htmlFor="session-custom-flag" className="sr-only">
                      Add a custom error tag
                    </label>
                    <input
                      id="session-custom-flag"
                      value={customFlag}
                      onChange={(event) => setCustomFlag(event.target.value)}
                      onKeyDown={handleCustomFlagKeyDown}
                      placeholder="Add your own error tag…"
                      className="field min-w-0 flex-1 py-2 text-[12.5px]"
                      autoComplete="off"
                    />
                    <button
                      type="button"
                      onClick={addCustomFlag}
                      disabled={!customFlag.trim()}
                      className="btn btn-soft shrink-0 px-3 py-2 text-[12px]"
                    >
                      <Plus size={13} aria-hidden="true" />
                      Add
                    </button>
                  </div>
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>

              {flaggedErrors.length > 0 ? (
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="detail-label">
                    Attached
                  </span>
                  {flaggedErrors.map((tag) => (
                    <span key={tag} className="flag-tag flag-tag-active">
                      {tag}
                      <button
                        type="button"
                        onClick={() => toggleFlag(tag)}
                        aria-label={`Remove ${tag} flag`}
                        className="-mr-0.5 rounded-full p-0.5 transition-colors hover:bg-[color-mix(in_srgb,var(--danger)_18%,transparent)]"
                      >
                        <X size={10} aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}
            </div>

            {saveProgress && saving ? (
              <p className="text-[12px] text-ink-mute" role="status">
                {saveProgress}
              </p>
            ) : null}

            {saveError ? (
              <p role="alert" className="form-alert">
                {saveError}
              </p>
            ) : null}

            <div className="flex flex-col-reverse gap-2.5 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
              {isEditing ? (
                <button
                  type="button"
                  onClick={cancelEdit}
                  className="btn btn-ghost self-start sm:self-auto"
                >
                  {FEATURE_COPY.en.edit.cancel}
                </button>
              ) : (
                <Link to="/" className="btn btn-ghost self-start sm:self-auto">
                  Cancel
                </Link>
              )}
              <motion.button
                type="submit"
                className="btn btn-primary"
                disabled={saving}
                whileTap={motionEnabled && !saving ? { scale: 0.975 } : undefined}
                transition={{ duration: 0.12 }}
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={saving ? 'saving' : 'idle'}
                    initial={motionEnabled ? { opacity: 0, y: 4 } : false}
                    animate={{ opacity: 1, y: 0 }}
                    exit={motionEnabled ? { opacity: 0, y: -4 } : undefined}
                    transition={{ duration: motionEnabled ? 0.14 : 0 }}
                    className="inline-flex items-center gap-2"
                  >
                    {saving ? (
                      <>
                        <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
                        {isEditing
                          ? FEATURE_COPY.en.edit.saving
                          : mode === 'class'
                            ? (saveProgress ?? 'Saving register…')
                            : 'Saving…'}
                      </>
                    ) : (
                      <>
                        <Check size={16} aria-hidden="true" />
                        {isEditing
                          ? FEATURE_COPY.en.edit.save
                          : mode === 'class'
                            ? `Save class register${classStudents.length > 0 ? ` (${classStudents.length})` : ''}`
                            : 'Save session'}
                      </>
                    )}
                  </motion.span>
                </AnimatePresence>
              </motion.button>
            </div>
          </div>

          {/* ------------------------------ preview ------------------------------ */}
          <aside className="no-scrollbar space-y-5 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:pr-1">
            <section className="glass rounded-[26px] p-5" aria-label="Session preview">
              <div className="flex items-center justify-between gap-2">
                <p className="eyebrow">Session preview</p>
                <Sparkles size={14} className="text-ink-mute" aria-hidden="true" />
              </div>

              {mode === 'individual' ? (
                <>
                  <div className="mt-4 flex items-center gap-3">
                    {selectedStudent ? (
                      <>
                        <Avatar name={selectedStudent.name} size="md" />
                        <div className="min-w-0">
                          <p className="truncate text-[13.5px] font-semibold leading-tight text-ink">
                            {selectedStudent.name}
                          </p>
                          {selectedStudent.nameMy ? (
                            <p
                              lang="my"
                              className="mt-0.5 truncate font-myanmar text-[13px] leading-snug text-ink-mute"
                            >
                              {selectedStudent.nameMy}
                            </p>
                          ) : null}
                        </div>
                      </>
                    ) : (
                      <>
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-dashed border-line-strong text-ink-mute">
                          <NotebookPen size={17} aria-hidden="true" />
                        </span>
                        <p className="text-sm text-ink-soft">Choose a student to preview the entry.</p>
                      </>
                    )}
                  </div>

                  <div className="mt-4 flex items-center gap-4 rounded-2xl border border-line bg-input p-4">
                    {presentOrLate ? (
                      overallBand ? (
                        <span className={`band ${BAND_CLASS[overallBand.key]} px-3 py-1.5 text-[12px]`}>
                          {overallBand.label}
                        </span>
                      ) : (
                        <span className="band border-dashed border-line-strong bg-transparent text-ink-mute">
                          Not rated
                        </span>
                      )
                    ) : (
                      <AttendancePill status={attendance} className="px-3 py-1.5 text-[12px]" />
                    )}
                    <div className="min-w-0 space-y-1.5 text-[12.5px]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {selectedSkillLabels.length > 0 ? (
                          selectedSkillLabels.map((skill) => <SkillPill key={skill} skill={skill} />)
                        ) : (
                          <span className="font-medium text-ink-soft">No skills selected</span>
                        )}
                      </div>
                      <p className="flex items-center gap-1.5 text-ink-soft">
                        <CalendarDays size={13} className="text-ink-mute" aria-hidden="true" />
                        {date ? formatDate(date) : 'No date'}
                      </p>
                      <p className="flex items-center gap-1.5 text-ink-soft">
                        <Clock size={13} className="text-ink-mute" aria-hidden="true" />
                        {Number.isFinite(durationNumber) && durationNumber > 0
                          ? `${Math.round(durationNumber)} min`
                          : 'Duration —'}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <LevelBadge level={effectiveLevel} />
                        <SourceBadge source={source} />
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="mt-4 flex items-center gap-3">
                    <span className="skill-tile h-11 w-11 rounded-2xl" data-skill="Reading">
                      <SchoolIcon size={19} aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-semibold leading-tight text-ink">
                        {classSchool?.name ?? 'Select a group'}
                      </p>
                      <p className="mt-0.5 truncate text-[11.5px] text-ink-mute">
                        {classSchool?.schedule || 'Class register'}
                        {classSchool?.timezone ? ` · ${classSchool.timezone}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 rounded-2xl border border-line bg-input p-4">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {selectedSkillLabels.length > 0 ? (
                        selectedSkillLabels.map((skill) => <SkillPill key={skill} skill={skill} />)
                      ) : (
                        <span className="text-[12px] font-medium text-ink-soft">
                          Attendance-only register
                        </span>
                      )}
                    </div>
                    <p className="mt-2 flex items-center gap-1.5 text-[12.5px] text-ink-soft">
                      <CalendarDays size={13} className="text-ink-mute" aria-hidden="true" />
                      {date ? formatDate(date) : 'No date'}
                      <span className="text-ink-mute">·</span>
                      <Clock size={13} className="text-ink-mute" aria-hidden="true" />
                      {Number.isFinite(durationNumber) && durationNumber > 0
                        ? `${Math.round(durationNumber)} min`
                        : 'Duration —'}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <LevelBadge level={effectiveLevel} />
                      <SourceBadge source={source} />
                    </div>
                    {previewAttendanceSummary}
                  </div>
                </>
              )}

              {topicBlocks.filter((block) => block.title.trim() || block.focus.trim()).length > 0 ? (
                <ul className="mt-3 space-y-1.5">
                  {topicBlocks
                    .filter((block) => block.title.trim() || block.focus.trim())
                    .slice(0, 4)
                    .map((block) => (
                      <li key={block.id} className="text-[12px] leading-relaxed text-ink-soft">
                        <span className="font-medium text-ink-mute">
                          {block.title.trim() || 'Topic'}:
                        </span>{' '}
                        {block.title.trim() && block.focus.trim()
                          ? block.focus.trim()
                          : block.notes.trim() || block.title.trim()}
                      </li>
                    ))}
                  {topicBlocks.filter((block) => block.title.trim() || block.focus.trim()).length >
                  4 ? (
                    <li className="text-[11px] text-ink-mute">
                      +
                      {topicBlocks.filter((block) => block.title.trim() || block.focus.trim())
                        .length - 4}{' '}
                      more topic blocks
                    </li>
                  ) : null}
                </ul>
              ) : lessonTopic.trim() ? (
                <p className="mt-3 text-[12px] leading-relaxed text-ink-soft">
                  <span className="font-medium text-ink-mute">Lesson:</span> {lessonTopic.trim()}
                </p>
              ) : null}
              {nextLessonTopic.trim() ? (
                <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
                  <span className="font-medium text-ink-mute">Next lesson:</span>{' '}
                  {nextLessonTopic.trim()}
                </p>
              ) : null}
              {mode === 'individual' && selectedStudent ? (
                <p className="mt-3 text-[12px] leading-relaxed text-ink-mute">
                  {selectedSchool ? `${selectedSchool.name} · ` : ''}
                  {LEVEL_INFO[effectiveLevel].canDo}
                  {nextLevel(effectiveLevel) ? ` · next target ${nextLevel(effectiveLevel)}` : ''}
                </p>
              ) : null}
              {overallBand && (mode === 'individual' ? presentOrLate : true) ? (
                <p className="mt-2 text-[12px] leading-relaxed text-ink-mute">{overallBand.note}</p>
              ) : null}
            </section>

            <section className="glass rounded-[26px] p-5" aria-label="Session readiness">
              <div className="flex items-center justify-between gap-2">
                <p className="eyebrow">Session readiness</p>
                {overallBand ? (
                  <span className={`band ${BAND_CLASS[overallBand.key]}`}>
                    {overallBand.label}
                  </span>
                ) : null}
              </div>

              <div className="mt-3.5 flex items-center justify-between gap-3 rounded-2xl border border-line bg-input p-4">
                <div>
                  <p className="detail-label">
                    {mode === 'class' ? 'Shared checklist' : 'Overall session'}
                  </p>
                  <p className="mt-1.5 text-[15px] font-medium text-ink">
                    {overallBand ? overallBand.label : 'Not rated yet'}
                  </p>
                  <p className="mt-1 text-[11px] text-ink-mute">
                    {selectedChecks.length > 0
                      ? `${selectedChecks.length} checked sub-skill${selectedChecks.length === 1 ? '' : 's'}`
                      : 'Rate a sub-skill to see readiness'}
                  </p>
                </div>
                <TrafficLightCounts counts={lightCounts} showLabels />
              </div>

              {selectedSkillLabels.length > 0 ? (
                <ul className="mt-4 space-y-2">
                  {selectedSkillLabels.map((skill) => {
                    const skillPct = skillPercentages[skill]
                    const band = skillPct === undefined ? null : getScoreBand(skillPct)
                    return (
                      <li
                        key={skill}
                        className="flex items-center justify-between gap-3 text-[12.5px]"
                      >
                        <span className="flex items-center gap-1.5 font-medium text-ink">
                          <span
                            className="inline-flex text-[var(--skill-color)]"
                            data-skill={skill}
                            style={skillStyle(skill)}
                          >
                            <SkillIcon skill={skill} size={13} />
                          </span>
                          {skill}
                        </span>
                        {band ? (
                          <span className={`band ${BAND_CLASS[band.key]}`}>{band.label}</span>
                        ) : (
                          <span className="text-[11.5px] text-ink-mute">Not rated</span>
                        )}
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <p className="mt-4 text-[12.5px] leading-relaxed text-ink-soft">
                  Select skills to see their readiness categories.
                </p>
              )}
              {mode === 'class' && selectedChecks.length > 0 ? (
                <p className="mt-3 text-[11.5px] leading-relaxed text-ink-mute">
                  Applied only to Present &amp; Late students (
                  {classAttendanceCounts.present + classAttendanceCounts.late} of{' '}
                  {classStudents.length}).
                </p>
              ) : null}
            </section>

            <section className="glass rounded-[26px] p-5" aria-label="Needs improvement summary">
              <div className="flex items-center justify-between gap-2">
                <p className="eyebrow">Needs improvement</p>
                {lightCounts.red + lightCounts.yellow > 0 ? (
                  <span className="text-[11px] text-ink-mute">
                    {lightCounts.red + lightCounts.yellow} to revisit
                  </span>
                ) : null}
              </div>

              {selectedChecks.length === 0 ? (
                <p className="mt-3 text-[12.5px] leading-relaxed text-ink-soft">
                  Rate sub-skills with red or yellow lights to build the revisit list.
                </p>
              ) : needsImprovement.length === 0 ? (
                <p className="mt-3 flex items-start gap-2 rounded-2xl border border-line bg-input px-3 py-3 text-[12.5px] leading-relaxed text-ink-soft">
                  <Check size={14} className="mt-0.5 shrink-0 text-sage-strong" aria-hidden="true" />
                  No red or yellow sub-skills — this session looks solid.
                </p>
              ) : (
                <ul className="mt-3 space-y-1.5">
                  {needsImprovement.map((check) => (
                    <li
                      key={`${check.skill}-${check.id}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-line bg-input px-2.5 py-2"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-[12px] font-medium text-ink">
                          {check.label}
                        </span>
                        <span className="text-[10.5px] text-ink-mute">{check.skill}</span>
                      </span>
                      <TrafficLightPill light={check.rating}>
                        {check.rating === 'red' ? 'Re-teach' : 'Developing'}
                      </TrafficLightPill>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="glass rounded-[26px] p-5" aria-label="Next class cue">
              <div className="flex items-center justify-between gap-2">
                <p className="eyebrow">Next-class cue</p>
                <span className="text-[10.5px] text-ink-mute">Rule-based</span>
              </div>
              {suggestedCue ? (
                <>
                  <p className="mt-3 text-[12.5px] leading-relaxed text-ink-soft">{suggestedCue}</p>
                  <button
                    type="button"
                    onClick={() => setNextClassCue(suggestedCue)}
                    disabled={nextClassCue === suggestedCue}
                    className="btn btn-soft mt-3 px-3 py-1.5 text-[12px]"
                  >
                    <Sparkles size={13} aria-hidden="true" />
                    {nextClassCue === suggestedCue ? 'Cue applied' : 'Use this cue'}
                  </button>
                </>
              ) : (
                <p className="mt-3 text-[12px] leading-relaxed text-ink-soft">
                  Rate a red or yellow sub-skill and a short warm-up cue for the next class is
                  drafted here from those items — no external service needed.
                </p>
              )}
            </section>

            {mode === 'individual' ? (
              <section className="glass rounded-[26px] p-5" aria-label="Recent sessions">
                <div className="flex items-center justify-between gap-2">
                  <p className="eyebrow">Recent sessions</p>
                  {selectedStudent && recentSessions.length > 0 ? (
                    <Link
                      to={`/students/${selectedStudent.id}`}
                      className="text-[11.5px] font-medium text-sage-strong hover:underline"
                    >
                      View profile
                    </Link>
                  ) : null}
                </div>

                {!selectedStudent ? (
                  <p className="mt-3 text-[13px] leading-relaxed text-ink-soft">
                    Select a student to see their latest check-ins here.
                  </p>
                ) : recentSessions.length === 0 ? (
                  <p className="mt-3 text-[13px] leading-relaxed text-ink-soft">
                    No sessions yet for {selectedStudent.name.split(' ')[0]} — this will be their
                    first entry.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {recentSessions.map((session) => {
                      const sessionSkills = skillsForSession(session)
                      const sessionBand = getScoreBand(sessionOverallPercentage(session))
                      const isRegister = session.attendanceOnly === true
                      return (
                        <li
                          key={session.id}
                          className="flex items-center gap-3 rounded-2xl border border-line bg-input px-3 py-2.5"
                        >
                          <span
                            className={classNames(
                              'skill-tile h-8 w-8 rounded-full',
                              isRegister && 'is-muted',
                            )}
                            data-skill={session.skill}
                          >
                            <SkillIcon skill={session.skill} size={14} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[12.5px] font-medium text-ink">
                              {isRegister
                                ? 'Attendance only'
                                : session.lessonTopic || sessionSkills.join(' + ')}
                            </p>
                            <p className="truncate text-[11px] text-ink-mute">
                              {formatRelativeDate(session.date)} ·{' '}
                              {resolveSchoolTag(session.source, schoolTags).emoji}{' '}
                              {resolveSchoolTag(session.source, schoolTags).label}
                              {isRegister ? ` · ${session.attendance}` : ''}
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-0.5">
                            {isRegister ? (
                              <AttendancePill status={session.attendance ?? 'present'} />
                            ) : (
                              <span className={`band ${BAND_CLASS[sessionBand.key]}`}>
                                {sessionBand.label}
                              </span>
                            )}
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </section>
            ) : classSchool ? (
              <section className="glass rounded-[26px] p-5" aria-label="Class roster summary">
                <div className="flex items-center justify-between gap-2">
                  <p className="eyebrow">Roster</p>
                  <span className="text-[11px] text-ink-mute">
                    {classStudents.length} student{classStudents.length === 1 ? '' : 's'}
                  </span>
                </div>
                <p className="mt-2 text-[12px] leading-relaxed text-ink-soft">
                  {classSchool.description || 'No group notes yet.'}
                </p>
                <div className="mt-3 space-y-1.5 text-[12px] text-ink-soft">
                  <p>
                    <span className="text-ink-mute">School tag:</span> {selectedTag.emoji}{' '}
                    {selectedTag.label}
                  </p>
                  <p>
                    <span className="text-ink-mute">Entries to create:</span>{' '}
                    {classStudents.length} ({classAttendanceCounts.present + classAttendanceCounts.late}{' '}
                    attending
                    {selectedChecks.length > 0 ? ', scored if rated' : ', attendance-only'})
                  </p>
                </div>
              </section>
            ) : null}
          </aside>
        </form>
      )}

      <AnimatePresence>
        {lastDeletedHomework ? (
          <motion.div
            role="status"
            aria-live="polite"
            initial={motionEnabled ? { opacity: 0, y: 12, scale: 0.98 } : false}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={motionEnabled ? { opacity: 0, y: 12, scale: 0.98 } : { opacity: 0 }}
            transition={{ duration: motionEnabled ? 0.2 : 0, ease: 'easeOut' }}
            className="fixed inset-x-4 bottom-5 z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-line bg-[var(--glass-strong)] px-4 py-3 shadow-matte backdrop-blur-xl"
          >
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-medium text-ink">Homework deleted</p>
              <p className="truncate text-[11.5px] text-ink-mute">
                {lastDeletedHomework.title}
                {selectedStudent ? ` · ${selectedStudent.name}` : ''} ·{' '}
                <span lang="my" className="font-myanmar my-safe">
                  {MY_COPY.swipe.homeworkDeleted}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleUndoHomework()}
              className="btn btn-primary px-3 py-1.5 text-[12px]"
            >
              <Undo2 size={13} aria-hidden="true" />
              <span className="flex flex-col items-start leading-tight">
                <span>Undo</span>
                <span lang="my" className="font-myanmar my-safe text-[9.5px] font-normal">
                  {MY_COPY.swipe.undo}
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (undoHomeworkTimer.current) {
                  window.clearTimeout(undoHomeworkTimer.current)
                  undoHomeworkTimer.current = null
                }
                setLastDeletedHomework(null)
              }}
              aria-label="Dismiss undo message"
              className="rounded-full p-1 text-ink-mute transition-colors hover:bg-sage-soft hover:text-ink"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>
      </>
      )}

      {sayarCheckEnabled ? (
        <SayarCheckImportDialog
          open={sayarCheckImportOpen}
          onClose={() => setSayarCheckImportOpen(false)}
          focusStudentId={
            mode === 'individual' && selectedStudent ? selectedStudent.id : undefined
          }
          onApplyToSession={applySayarCheckSubmission}
        />
      ) : null}
    </motion.div>
  )
}
