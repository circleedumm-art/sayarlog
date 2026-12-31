import {
  ATTENDANCE_STATUSES,
  HOMEWORK_OUTCOMES,
  SESSION_EMOTIONS,
  SKILLS,
  TRAFFIC_LIGHTS,
  type AttendanceStatus,
  type ClassSource,
  type ConfidencePulse,
  type HesitationLevel,
  type HomeworkOutcome,
  type PinnedCheck,
  type PreviousHomeworkFeedback,
  type SessionEmotion,
  type SessionTopicBlock,
  type SessionVocabItem,
  type Skill,
  type TrafficLight,
} from '../types'
import type { SubskillDraftItem } from '../data/subskillChecklists'

/**
 * Per-student Log Session drafts (localStorage).
 * A draft is written while the teacher is still filling in a session and
 * restored the next time that student is selected on this device. Saving the
 * session (or discarding the draft) clears it.
 */

export type LogReflectionMode = 'quick' | 'private' | 'telegram'
export type LogDraftBySkill = Record<Skill, SubskillDraftItem[]>

export interface StudentSessionDraft {
  version: 1
  savedAt: string
  /** Stable id for an unsaved session that has started a SayarCheck link. */
  sessionId?: string
  date: string
  duration: string
  attendance: AttendanceStatus
  source: ClassSource
  selectedSkills: Skill[]
  /** Tier 2 sub-skill ids selected (checked) for this session draft. */
  selectedSubskills: string[]
  drafts: LogDraftBySkill
  /** Tier 3 diagnostic check ids flagged during this draft. */
  flaggedDiagnosticIds: string[]
  /** Tier 3 diagnostic check ids quick-checked during this draft. */
  checkedDiagnosticIds: string[]
  lessonTopic: string
  nextLessonTopic: string
  task: string
  notes: string
  skillNotes: Partial<Record<Skill, string>>
  homeworkNote: string
  linkedHomeworkId?: string
  isExam?: boolean
  examTitle?: string
  nextClassCue: string
  flaggedErrors: string[]
  reflectionMode: LogReflectionMode
  confidencePulse?: ConfidencePulse
  pinnedChecks?: PinnedCheck[]
  topicBlocks?: SessionTopicBlock[]
  emotion?: SessionEmotion
  previousHomeworkFeedback?: PreviousHomeworkFeedback[]
  vocabulary?: SessionVocabItem[]
}

export type StudentSessionDraftInput = Omit<StudentSessionDraft, 'version' | 'savedAt'>

const KEY_PREFIX = 'sayarlog:log-draft:v1:'
const EDIT_KEY_PREFIX = 'sayarlog:log-edit-draft:v1:'
const REFLECTION_MODES: readonly LogReflectionMode[] = ['quick', 'private', 'telegram']

export function studentDraftKey(studentId: string): string {
  return `${KEY_PREFIX}${studentId}`
}

export function editSessionDraftKey(sessionId: string): string {
  return `${EDIT_KEY_PREFIX}${sessionId}`
}

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function sanitizeItem(raw: unknown): SubskillDraftItem | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const id = text(item.id)
  const label = text(item.label)
  if (!id || !label) return null
  const rating =
    typeof item.rating === 'string' && TRAFFIC_LIGHTS.includes(item.rating as TrafficLight)
      ? (item.rating as TrafficLight)
      : null
  return {
    id,
    label,
    prompt: text(item.prompt),
    guidance: text(item.guidance),
    checked: item.checked !== false ? true : false,
    rating,
    origin: item.origin === 'custom' ? 'custom' : item.origin === 'cefr' ? 'cefr' : 'core',
  }
}

function sanitizeIdList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  raw.forEach((entry) => {
    if (typeof entry === 'string' && entry.trim()) seen.add(entry.trim())
  })
  return [...seen]
}

function sanitizeDrafts(raw: unknown): Partial<LogDraftBySkill> {
  const result: Partial<LogDraftBySkill> = {}
  if (!raw || typeof raw !== 'object') return result
  const record = raw as Record<string, unknown>
  SKILLS.forEach((skill) => {
    const list = record[skill]
    if (!Array.isArray(list)) return
    const items = list
      .map(sanitizeItem)
      .filter((item): item is SubskillDraftItem => item !== null)
    if (items.length > 0) result[skill] = items
  })
  return result
}

function sanitizeTopicBlocks(raw: unknown): SessionTopicBlock[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const blocks: SessionTopicBlock[] = []
  ;(raw as unknown[]).forEach((entry, index) => {
    if (!entry || typeof entry !== 'object') return
    const item = entry as Record<string, unknown>
    const title = text(item.title)
    const focus = text(item.focus)
    const notes = text(item.notes)
    if (!title.trim() && !focus.trim() && !notes.trim()) return
    const id = text(item.id) || `block-${index + 1}`
    const block: SessionTopicBlock = { id, title, focus, notes }
    if (typeof item.skill === 'string' && SKILLS.includes(item.skill as Skill)) {
      block.skill = item.skill as Skill
    }
    if (typeof item.cefr === 'string' && item.cefr) block.cefr = item.cefr as SessionTopicBlock['cefr']
    blocks.push(block)
  })
  return blocks.length > 0 ? blocks : undefined
}

function sanitizePreviousHomeworkFeedback(raw: unknown): PreviousHomeworkFeedback[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const items: PreviousHomeworkFeedback[] = []
  ;(raw as unknown[]).forEach((entry) => {
    if (!entry || typeof entry !== 'object') return
    const item = entry as Record<string, unknown>
    const title = text(item.title)
    if (!title.trim()) return
    const outcome = HOMEWORK_OUTCOMES.includes(item.outcome as HomeworkOutcome)
      ? (item.outcome as HomeworkOutcome)
      : 'missing'
    const feedback: PreviousHomeworkFeedback = { title, outcome }
    if (typeof item.homeworkId === 'string' && item.homeworkId) feedback.homeworkId = item.homeworkId
    if (typeof item.grade === 'string' && item.grade) feedback.grade = item.grade
    if (typeof item.comment === 'string' && item.comment) feedback.comment = item.comment
    items.push(feedback)
  })
  return items.length > 0 ? items : undefined
}

function sanitizeVocabulary(raw: unknown): SessionVocabItem[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const items: SessionVocabItem[] = []
  const seen = new Set<string>()
  ;(raw as unknown[]).forEach((entry) => {
    if (!entry || typeof entry !== 'object') return
    const item = entry as Record<string, unknown>
    const term = text(item.term).replace(/\s+/g, ' ').trim().slice(0, 240)
    if (!term) return
    const key = term.toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    const meaning = text(item.meaning).replace(/\s+/g, ' ').trim().slice(0, 600)
    const example = text(item.example).replace(/\s+/g, ' ').trim().slice(0, 600)
    items.push({ term, meaning, ...(example ? { example } : {}) })
  })
  return items.length > 0 ? items : undefined
}

function readDraftByKey(key: string): StudentSessionDraft | null {
  if (!key) return null
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Record<string, unknown> | null
    if (!parsed || typeof parsed !== 'object' || parsed.version !== 1) return null
    const savedAt = text(parsed.savedAt)
    if (!savedAt) return null
    const attendance = ATTENDANCE_STATUSES.includes(parsed.attendance as AttendanceStatus)
      ? (parsed.attendance as AttendanceStatus)
      : 'present'
    const selectedSkills = Array.isArray(parsed.selectedSkills)
      ? SKILLS.filter((skill) => (parsed.selectedSkills as unknown[]).includes(skill))
      : []
    const drafts = sanitizeDrafts(parsed.drafts)
    const selectedSubskills = sanitizeIdList(parsed.selectedSubskills)
    const flaggedDiagnosticIds = sanitizeIdList(parsed.flaggedDiagnosticIds)
    const checkedDiagnosticIds = sanitizeIdList(parsed.checkedDiagnosticIds)
    const skillNotes: Partial<Record<Skill, string>> = {}
    if (parsed.skillNotes && typeof parsed.skillNotes === 'object') {
      const rawNotes = parsed.skillNotes as Record<string, unknown>
      SKILLS.forEach((skill) => {
        const value = text(rawNotes[skill])
        if (value.trim()) skillNotes[skill] = value.slice(0, 400)
      })
    }
    const reflectionMode = REFLECTION_MODES.includes(parsed.reflectionMode as LogReflectionMode)
      ? (parsed.reflectionMode as LogReflectionMode)
      : 'quick'
    const flaggedErrors = Array.isArray(parsed.flaggedErrors)
      ? (parsed.flaggedErrors as unknown[]).filter((tag): tag is string => typeof tag === 'string')
      : []
    const filledDrafts = SKILLS.reduce((acc, skill) => {
      acc[skill] = drafts[skill] ?? []
      return acc
    }, {} as LogDraftBySkill)

    const rawPulse = parsed.confidencePulse
    let confidencePulse: ConfidencePulse | undefined
    if (rawPulse && typeof rawPulse === 'object') {
      const pulse = rawPulse as Record<string, unknown>
      const accuracy = TRAFFIC_LIGHTS.includes(pulse.accuracy as TrafficLight)
        ? (pulse.accuracy as TrafficLight)
        : undefined
      const hesitation =
        pulse.hesitation === 'low' || pulse.hesitation === 'medium' || pulse.hesitation === 'high'
          ? (pulse.hesitation as HesitationLevel)
          : undefined
      if (accuracy && hesitation) confidencePulse = { accuracy, hesitation }
    }
    const pinnedChecks: PinnedCheck[] = []
    if (Array.isArray(parsed.pinnedChecks)) {
      ;(parsed.pinnedChecks as unknown[]).forEach((entry, index) => {
        if (!entry || typeof entry !== 'object') return
        const item = entry as Record<string, unknown>
        const skill = item.skill
        const label = text(item.label)
        if (!SKILLS.includes(skill as Skill) || !label) return
        pinnedChecks.push({
          id: text(item.id) || `pinned-${index + 1}`,
          skill: skill as Skill,
          label,
          prompt: text(item.prompt) || label,
        })
      })
    }

    const topicBlocks = sanitizeTopicBlocks(parsed.topicBlocks)
    const emotion = SESSION_EMOTIONS.includes(parsed.emotion as SessionEmotion)
      ? (parsed.emotion as SessionEmotion)
      : undefined
    const previousHomeworkFeedback = sanitizePreviousHomeworkFeedback(
      parsed.previousHomeworkFeedback,
    )
    const vocabulary = sanitizeVocabulary(parsed.vocabulary)

    return {
      version: 1,
      savedAt,
      ...(typeof parsed.sessionId === 'string' && parsed.sessionId.trim()
        ? { sessionId: parsed.sessionId.trim() }
        : {}),
      date: text(parsed.date),
      duration: text(parsed.duration, '90'),
      attendance,
      source: text(parsed.source, 'school') as ClassSource,
      selectedSkills,
      selectedSubskills,
      drafts: filledDrafts,
      flaggedDiagnosticIds,
      checkedDiagnosticIds,
      lessonTopic: text(parsed.lessonTopic),
      nextLessonTopic: text(parsed.nextLessonTopic),
      task: text(parsed.task),
      notes: text(parsed.notes),
      skillNotes,
      homeworkNote: text(parsed.homeworkNote),
      ...(typeof parsed.linkedHomeworkId === 'string' && parsed.linkedHomeworkId
        ? { linkedHomeworkId: parsed.linkedHomeworkId }
        : {}),
      ...(parsed.isExam === true ? { isExam: true } : {}),
      ...(typeof parsed.examTitle === 'string' && parsed.examTitle.trim()
        ? { examTitle: parsed.examTitle.trim().slice(0, 160) }
        : {}),
      nextClassCue: text(parsed.nextClassCue),
      flaggedErrors,
      reflectionMode,
      ...(confidencePulse ? { confidencePulse } : {}),
      ...(pinnedChecks.length > 0 ? { pinnedChecks } : {}),
      ...(topicBlocks ? { topicBlocks } : {}),
      ...(emotion ? { emotion } : {}),
      ...(previousHomeworkFeedback ? { previousHomeworkFeedback } : {}),
      ...(vocabulary ? { vocabulary } : {}),
    }
  } catch {
    return null
  }
}

export function readStudentSessionDraft(studentId: string): StudentSessionDraft | null {
  return readDraftByKey(studentDraftKey(studentId))
}

export function readEditSessionDraft(sessionId: string): StudentSessionDraft | null {
  return readDraftByKey(editSessionDraftKey(sessionId))
}

function writeDraftByKey(key: string, draft: StudentSessionDraftInput): void {
  if (!key) return
  try {
    const payload: StudentSessionDraft = {
      version: 1,
      ...draft,
      savedAt: new Date().toISOString(),
    }
    window.localStorage.setItem(key, JSON.stringify(payload))
  } catch {
    // Storage may be full or unavailable — drafting is best-effort.
  }
}

function clearDraftByKey(key: string): void {
  if (!key) return
  try {
    window.localStorage.removeItem(key)
  } catch {
    // ignore
  }
}

export function writeStudentSessionDraft(
  studentId: string,
  draft: StudentSessionDraftInput,
): void {
  writeDraftByKey(studentDraftKey(studentId), draft)
}

export function clearStudentSessionDraft(studentId: string): void {
  clearDraftByKey(studentDraftKey(studentId))
}

export function writeEditSessionDraft(
  sessionId: string,
  draft: StudentSessionDraftInput,
): void {
  writeDraftByKey(editSessionDraftKey(sessionId), draft)
}

export function clearEditSessionDraft(sessionId: string): void {
  clearDraftByKey(editSessionDraftKey(sessionId))
}

/** Only treat a draft as worth recovering once the teacher has entered something. */
export function hasSessionDraftContent(draft: StudentSessionDraftInput): boolean {
  if (draft.sessionId) return true
  const hasText = [
    draft.lessonTopic,
    draft.task,
    draft.notes,
    draft.homeworkNote,
    draft.nextClassCue,
  ].some((value) => value.trim().length > 0)
  if (hasText) return true
  if (draft.flaggedErrors.length > 0) return true
  if (draft.flaggedDiagnosticIds.length > 0) return true
  if (draft.checkedDiagnosticIds.length > 0) return true
  if (draft.selectedSubskills.length > 0) return true
  if (draft.attendance !== 'present') return true
  if (draft.confidencePulse) return true
  if ((draft.pinnedChecks?.length ?? 0) > 0) return true
  if (draft.emotion) return true
  if ((draft.topicBlocks?.length ?? 0) > 0) return true
  if ((draft.vocabulary?.length ?? 0) > 0) return true
  if (Object.values(draft.skillNotes).some((value) => typeof value === 'string' && value.trim())) {
    return true
  }
  return SKILLS.some((skill) =>
    (draft.drafts[skill] ?? []).some((item) => item.rating !== null),
  )
}
