import type {
  AttendanceStatus,
  CustomDiagnosticCheck,
  HomeworkOutcome,
  HomeworkStatus,
  SessionEmotion,
  Skill,
  SubskillCheck,
  VibeStamp,
} from '../types'
import type { ReflectionPromptKey } from './reflection'
import {
  getAssessmentSubskill,
  getDiagnosticCheck,
  legacySubskillIdToAssessmentId,
  type CambridgeFocus,
} from './assessmentChecklist'
import { MY_COPY } from './copy/my'

/**
 * Lightweight bilingual helpers for student-facing share output.
 * Internal error tags, flagged L1 notes and private teacher memos are never
 * rendered through these helpers — the share flow only passes green wins,
 * topics and focus labels.
 *
 * Myanmar (Burmese) copy is NOT written here: every Burmese string lives in the
 * central copy slot at `src/lib/copy/my.ts` so verified rewrites can be dropped
 * in without touching component code.
 */
export type ShareLang = 'en' | 'my'

/** True when the browser/device UI language is Myanmar (Burmese). */
export function browserPrefersMyanmar(): boolean {
  if (typeof navigator === 'undefined') return false
  const candidates = [...(navigator.languages ?? []), navigator.language].filter(Boolean)
  return candidates.some((value) => value.toLowerCase().startsWith('my'))
}

export const SHARE_LANG_LABELS: Record<ShareLang, string> = {
  en: 'English',
  my: MY_COPY.shareLangLabel,
}

/** Burmese labels, sourced from the central copy slot. */
export const SUBSKILL_LABELS_MY: Record<string, string> = MY_COPY.subskillLabels
export const SKILL_LABELS_MY: Record<Skill, string> = MY_COPY.skillLabels

export function skillLabel(skill: Skill, lang: ShareLang): string {
  return lang === 'my' ? (SKILL_LABELS_MY[skill] ?? skill) : skill
}

/** Translate a sub-skill label to natural Burmese when a known id exists. */
export function subskillLabel(
  check: Pick<SubskillCheck, 'id' | 'label'> | string,
  lang: ShareLang,
): string {
  if (lang === 'en') return typeof check === 'string' ? check : check.label
  const key = typeof check === 'string' ? check : check.id
  if (key && SUBSKILL_LABELS_MY[key]) return SUBSKILL_LABELS_MY[key]
  const canonical = key ? legacySubskillIdToAssessmentId(key) : null
  if (canonical && SUBSKILL_LABELS_MY[canonical]) return SUBSKILL_LABELS_MY[canonical]
  // Tolerate legacy/custom checks whose id is missing by matching the English label.
  if (typeof check !== 'string') {
    const match = Object.entries(SUBSKILL_LABELS_MY).find(([, value]) => value === check.label)
    if (match) return check.label
  }
  return typeof check === 'string' ? check : check.label
}

export function myanmarCheckLabel(check: Pick<SubskillCheck, 'id' | 'label'>): string {
  if (SUBSKILL_LABELS_MY[check.id]) return SUBSKILL_LABELS_MY[check.id]
  const canonical = legacySubskillIdToAssessmentId(check.id)
  if (canonical && SUBSKILL_LABELS_MY[canonical]) return SUBSKILL_LABELS_MY[canonical]
  return check.label
}

/** Positive Can-Do label for a Tier 3 check, including teacher-authored checks. */
export function diagnosticLabel(
  id: string,
  lang: ShareLang = 'en',
  customDiagnostics?: ReadonlyArray<CustomDiagnosticCheck>,
): string {
  const custom = customDiagnostics?.find((entry) => entry.id === id && !entry.deleted)
  if (custom) {
    return lang === 'my' ? custom.labelMy?.trim() || custom.labelEn : custom.labelEn
  }
  const entry = getDiagnosticCheck(id)?.check
  if (!entry) return id
  if (lang === 'my') {
    const labels: Record<string, string> = MY_COPY.diagnosticLabels
    return labels[id] ?? entry.labelEn
  }
  return entry.labelEn
}

/** Canonical Tier 2 sub-skill label for an id (supports legacy ids). */
export function assessmentSubskillLabel(id: string, lang: ShareLang): string {
  const subskill = getAssessmentSubskill(id)
  const label = subskill?.labelEn ?? id
  if (lang === 'my') return SUBSKILL_LABELS_MY[subskill?.id ?? id] ?? label
  return label
}

/** Copy for the saved-session recap on the Log Session screen. */
export interface RecapCopy {
  greenWins: string
  noGreen: string
  nextFocus: string
  cue: string
  sessionFallback: string
  continueFocus: string
  copyRecap: string
  copied: string
  topic: string
}

export const RECAP_LABELS: Record<ShareLang, RecapCopy> = {
  en: {
    greenWins: 'Green wins',
    noGreen: 'No green ratings this session',
    nextFocus: 'Next focus',
    cue: 'Cue',
    sessionFallback: 'Session',
    continueFocus: 'Continue with the current focus skills',
    copyRecap: 'Copy recap',
    copied: 'Copied recap',
    topic: 'Topic',
  },
  my: MY_COPY.recap,
}

/** Copy for the post-class reflection deck (vibe stamps + 3-card prompts). */
export interface ReflectionCopy {
  eyebrow: string
  title: string
  subtitle: string
  vibeLabel: string
  vibeHint: string
  clearVibe: string
  vibeLabels: Record<VibeStamp, string>
  cardsLabel: string
  cardCounter: (current: number, total: number) => string
  prompts: Record<ReflectionPromptKey, { title: string; hint: string; placeholder: string }>
  prevCard: string
  nextCard: string
  flipHint: string
  save: string
  saving: string
  saved: string
  saveError: string
  copyRecap: string
  copied: string
  copyFailed: string
  langLabel: string
  recapTitle: string
  recapDate: string
  recapTopic: string
  recapVibe: string
  recapEmpty: string
  optionalNote: string
}

export const REFLECTION_COPY: Record<ShareLang, ReflectionCopy> = {
  en: {
    eyebrow: 'Post-class reflection',
    title: 'Reflection deck',
    subtitle: 'Optional two-minute debrief — stamp the vibe, then flip through three prompts.',
    vibeLabel: 'Teacher vibe stamp',
    vibeHint: 'Tap one — saved instantly',
    clearVibe: 'Clear stamp',
    vibeLabels: {
      'in-the-zone': 'In the Zone',
      breakthrough: 'Breakthrough',
      'gentle-reset': 'Gentle Reset',
      'high-energy': 'High Energy',
      'deep-drill': 'Deep Drill',
    },
    cardsLabel: 'Three-card reflection',
    cardCounter: (current, total) => `Card ${current} of ${total}`,
    prompts: {
      biggestWin: {
        title: 'Biggest win',
        hint: 'What clicked for your learner today?',
        placeholder: 'One clear win from today…',
      },
      surprisingMoment: {
        title: 'Surprising moment',
        hint: 'What caught you off guard — a strength or a gap?',
        placeholder: 'Something unexpected happened…',
      },
      nextClassHook: {
        title: 'Next-class hook',
        hint: 'The one line or activity that will open the next class.',
        placeholder: 'Start next time with…',
      },
    },
    prevCard: 'Previous',
    nextCard: 'Next',
    flipHint: 'Swipe the header or flip with the arrows',
    save: 'Save reflection',
    saving: 'Saving…',
    saved: 'Reflection saved',
    saveError: 'Could not save this reflection. Try again.',
    copyRecap: 'Copy recap',
    copied: 'Copied recap',
    copyFailed: 'Clipboard unavailable — try again or select the text.',
    langLabel: 'Reflection language',
    recapTitle: 'Reflection recap',
    recapDate: 'Date',
    recapTopic: 'Topic',
    recapVibe: 'Vibe',
    recapEmpty: 'No reflection notes yet.',
    optionalNote: 'Optional · only you see this unless you copy or share it.',
  },
  my: MY_COPY.reflection,
}

/** Copy for the 3-line Telegram recap. */
export interface TelegramRecapCopy {
  topic: string
  wins: string
  nextFocus: string
  defaultTopic: string
  defaultWins: string
  defaultFocus: string
}

export const TELEGRAM_RECAP_LABELS: Record<ShareLang, TelegramRecapCopy> = {
  en: {
    topic: 'Topic',
    wins: 'Wins',
    nextFocus: 'Next focus',
    defaultTopic: 'Progress check-in',
    defaultWins: 'Building confidence step by step',
    defaultFocus: 'Keep practising the current focus skills',
  },
  my: MY_COPY.telegramRecap,
}

export interface ReportCopy {
  brandSubtitle: string
  overallTitle: string
  dailyTitle: string
  rangeTitle: string
  overallBadge: string
  dailyBadge: string
  rangeBadge: string
  preparedBy: string
  updatedOn: string
  levelLabel: string
  targetLabel: string
  groupLabel: string
  unassignedGroup: string
  sessionsLogged: string
  attendance: string
  assessedSkills: string
  noSkills: string
  progressTrend: string
  trendNote: (count: number) => string
  noTrend: string
  keyStrengths: string
  noStrengths: string
  targetTitle: string
  targetFallback: string
  range: {
    fromLabel: string
    toLabel: string
    empty: string
    autoOrder: string
    sessionsInRange: string
    durationLabel: string
    dateRangeNote: (from: string, to: string) => string
    sessionsTitle: string
    dateColumn: string
    noSessions: string
    moreSessions: (count: number) => string
    vocabularyTitle: string
    noVocabulary: string
    moreWords: (count: number) => string
    homeworkTitle: string
    noHomework: string
    moreHomework: (count: number) => string
    focusTitle: string
    noFocus: string
    exportPdf: string
    exportPdfError: string
    pdfOpened: string
    exporting: string
  }
  daily: {
    duration: string
    minutes: (count: number) => string
    lessonTopic: string
    noTopic: string
    attendanceLabel: string
    skillsTitle: string
    noSkills: string
    winsTitle: string
    noWins: string
    homework: string
    noHomework: string
    nextCue: string
    noCue: string
    nextLesson: string
    noNextLesson: string
  }
  attendanceStatus: Record<AttendanceStatus, string>
  homeworkStatus: Record<HomeworkStatus, string>
  homeworkDueLabel: string
  homeworkFeedbackLabel: string
  noHomeworkFeedback: string
  homeworkSection: string
  noPendingHomework: string
  notesTitle: string
  errorFlagsTitle: string
  noErrorFlags: string
  selectedSubskillsTitle: string
  noSelectedSubskills: string
  flaggedDiagnosticsTitle: string
  noFlaggedDiagnostics: string
  examLabel: string
  focusLabels: Record<CambridgeFocus, string>
  footerLeft: string
  footerNotesIncluded: string
  footerNotesOmitted: string
  footerFlagsIncluded: string
  footerFlagsHidden: string
  cefr: (level: string) => string
  target: (level: string) => string
  caption: {
    progressHeading: string
    dailyHeading: string
    rangeHeading: string
    period: string
    sessions: string
    levelLine: (level: string, target: string) => string
    strengths: string
    target: string
    topic: string
    attendance: string
    skills: string
    wins: string
    homework: string
    nextCue: string
    nextLesson: string
    defaultTopic: string
    focusDefault: string
  }
  fontStack: string
}

/** Copy for the two matte-glass PNG report cards (EN / MY). */
export const REPORT_COPY: Record<ShareLang, ReportCopy> = {
  en: {
    brandSubtitle: 'Learning report',
    overallTitle: 'Overall Progress',
    dailyTitle: 'Daily Session Report',
    rangeTitle: 'Session Range Report',
    overallBadge: 'Progress card',
    dailyBadge: 'Session card',
    rangeBadge: 'Range card',
    preparedBy: 'Prepared by',
    updatedOn: 'Updated',
    levelLabel: 'Level',
    targetLabel: 'Target',
    groupLabel: 'Group',
    unassignedGroup: 'No group',
    sessionsLogged: 'Sessions logged',
    attendance: 'Attendance',
    assessedSkills: 'Assessed skills',
    noSkills: 'No skills assessed yet — unassessed skills stay off this card.',
    progressTrend: 'Progress trend',
    trendNote: (count) =>
      count > 0
        ? `Readiness trend · last ${count} assessed session${count === 1 ? '' : 's'}`
        : 'No assessed sessions yet',
    noTrend: 'Log a scored session to see the trend appear here.',
    keyStrengths: 'Key strengths',
    noStrengths: 'No green ratings yet — strengths will appear as sessions build up.',
    targetTitle: 'Target',
    targetFallback: 'Keep building the current focus skills.',
    range: {
      fromLabel: 'From session',
      toLabel: 'To session',
      empty: 'No sessions logged yet — log a session to build a range report.',
      autoOrder: 'Sessions are ordered oldest to newest automatically.',
      sessionsInRange: 'Sessions in range',
      durationLabel: 'Total duration',
      dateRangeNote: (from, to) => `${from} → ${to}`,
      sessionsTitle: 'Sessions in this range',
      dateColumn: 'Date',
      noSessions: 'No sessions in this range.',
      moreSessions: (count) =>
        `+${count} more session${count === 1 ? '' : 's'} in the full PDF export`,
      vocabularyTitle: 'Vocabulary taught',
      noVocabulary: 'No vocabulary recorded in this range.',
      moreWords: (count) =>
        `+${count} more word${count === 1 ? '' : 's'} in the full PDF export`,
      homeworkTitle: 'Homework set in this range',
      noHomework: 'No homework noted in this range.',
      moreHomework: (count) =>
        `+${count} more homework note${count === 1 ? '' : 's'} in the full PDF export`,
      focusTitle: 'Next focus',
      noFocus: 'Keep building the current focus skills.',
      exportPdf: 'Download PDF',
      exportPdfError:
        'Could not open the PDF print view. Please allow pop-ups and try again.',
      pdfOpened: 'PDF print view opened — choose “Save as PDF”.',
      exporting: 'Preparing PDF…',
    },
    daily: {
      duration: 'Duration',
      minutes: (count) => `${count} min`,
      lessonTopic: 'Lesson topic',
      noTopic: 'Lesson topic not recorded',
      attendanceLabel: 'Attendance',
      skillsTitle: 'Assessed today',
      noSkills: 'No scored skills in this session (attendance-only).',
      winsTitle: 'Wins today',
      noWins: 'No green ratings in this session.',
      homework: 'Homework',
      noHomework: 'No homework noted',
      nextCue: 'Next-class cue',
      noCue: 'No next-class cue noted',
      nextLesson: 'Next lesson',
      noNextLesson: 'No next lesson topic set',
    },
    attendanceStatus: {
      present: 'Present',
      late: 'Late',
      excused: 'Excused',
      absent: 'Absent',
    },
    homeworkStatus: {
      assigned: 'Assigned',
      submitted: 'Submitted',
      reviewed: 'Reviewed',
      overdue: 'Overdue',
    },
    homeworkDueLabel: 'Due',
    homeworkFeedbackLabel: 'Feedback',
    noHomeworkFeedback: 'No feedback yet',
    homeworkSection: 'Recent homework',
    noPendingHomework: 'No pending homework.',
    notesTitle: 'Teacher notes',
    errorFlagsTitle: 'Internal error flags',
    noErrorFlags: 'No error flags recorded.',
    selectedSubskillsTitle: 'Selected sub-skills',
    noSelectedSubskills: 'No sub-skills selected yet.',
    flaggedDiagnosticsTitle: 'Flagged diagnostic checks',
    noFlaggedDiagnostics: 'No flagged diagnostic checks.',
    examLabel: 'Exam',
    focusLabels: {
      communicative: 'Communicative',
      discourse: 'Discourse',
      pronunciation: 'Pronunciation',
      'language-control': 'Language control',
    },
    footerLeft: 'SayarLog · Calm records for thoughtful teaching',
    footerNotesIncluded: 'Teacher notes included by choice',
    footerNotesOmitted: 'Private memos omitted',
    footerFlagsIncluded: 'Internal error flags shown by choice',
    footerFlagsHidden: 'Internal error flags hidden',
    cefr: (level) => `CEFR ${level}`,
    target: (level) => `Target ${level}`,
    caption: {
      progressHeading: 'Progress report',
      dailyHeading: 'Daily session report',
      rangeHeading: 'Session range report',
      period: 'Period',
      sessions: 'Sessions',
      levelLine: (level, target) => `Level ${level} → target ${target}`,
      strengths: 'Key strengths',
      target: 'Target',
      topic: 'Lesson topic',
      attendance: 'Attendance',
      skills: 'Assessed today',
      wins: 'Wins',
      homework: 'Homework',
      nextCue: 'Next-class cue',
      nextLesson: 'Next lesson',
      defaultTopic: 'Lesson topic not recorded',
      focusDefault: 'Keep building the current focus skills',
    },
    fontStack:
      '"Ovelion Regular", "Ovelion", "MyanmarSanpya", ui-sans-serif, system-ui, sans-serif',
  },
  my: MY_COPY.report,
}


/** Copy for editing, emotions, homework feedback, exam cadence, topics & banks. */
export interface FeatureCopy {
  edit: {
    banner: string
    hint: string
    cancel: string
    save: string
    saving: string
    editAction: string
    editSession: string
    saved: string
    saveError: string
    notFound: string
  }
  emotion: {
    title: string
    hint: string
    clear: string
    saving: string
    saved: string
    saveError: string
    optional: string
    labels: Record<SessionEmotion, string>
  }
  needToImprove: string
  /** Wording for a flagged Tier 3 Can-Do check added to session notes. */
  flaggedRecap: (phrase: string, skillLabel: string) => string
  homework: {
    title: string
    hint: string
    none: string
    outcome: string
    outcomes: Record<HomeworkOutcome, string>
    grade: string
    gradePlaceholder: string
    comment: string
    commentPlaceholder: string
    save: string
    saving: string
    saved: string
    saveError: string
    feedbackLabel: string
    noFeedback: string
  }
  exam: {
    title: string
    label: string
    hint: string
    intervalUnit: string
    sessionsSince: (count: number) => string
    due: string
    upcoming: (count: number) => string
    onTrack: string
    recordExam: string
    resetMilestone: string
    resetHint: string
    groupDefault: string
    studentOverride: string
    useGroupDefault: string
    sinceLabel: string
    examSession: string
    examSessionHint: string
    examTitleLabel: string
    examTitlePlaceholder: string
    examBadge: string
  }
  topics: {
    title: string
    hint: string
    addBlock: string
    removeBlock: string
    blockTitle: string
    blockTitlePlaceholder: string
    focus: string
    focusPlaceholder: string
    notes: string
    notesPlaceholder: string
    skill: string
    cefr: string
    empty: string
    primaryLabel: string
    suggestedTitle: string
    suggestedHint: string
    insert: string
    inserted: string
    noSuggestions: string
  }
  vocabulary: {
    title: string
    subtitle: string
    composerTitle: string
    composerHint: string
    placeholder: string
    termPlaceholder: string
    meaningPlaceholder: string
    examplePlaceholder: string
    addItem: string
    removeItem: string
    suggestionsTitle: string
    suggestionsHint: string
    noSuggestions: string
    alreadyTaughtOthers: string
    taughtTo: string
    noStudents: string
    detachStudent: string
    attachToStudent: string
    savedNote: string
    manager: {
      addEntry: string
      editEntry: string
      deleteEntry: string
      saveEntry: string
      saving: string
      saved: string
      saveError: string
      cancel: string
      searchPlaceholder: string
      filterStudent: string
      filterAllStudents: string
      empty: string
      deleteConfirm: string
      entryCount: (count: number) => string
      exportPng: string
      exportPdf: string
      exportError: string
      exporting: string
      exportTitle: string
      exportedOn: string
      detachStudent: string
      sessionCount: (count: number) => string
      fields: {
        term: string
        meaning: string
        example: string
      }
    }
  }
}

export const FEATURE_COPY: Record<ShareLang, FeatureCopy> = {
  en: {
    edit: {
      banner: 'Editing past session',
      hint: 'Changes update this session record without creating a new one.',
      cancel: 'Cancel',
      save: 'Save changes',
      saving: 'Saving…',
      editAction: 'Edit',
      editSession: 'Edit session',
      saved: 'Changes saved',
      saveError: 'Could not save changes — try again.',
      notFound: 'The session to edit could not be found.',
    },
    emotion: {
      title: 'Session emotion',
      hint: 'Tap one — saved instantly',
      clear: 'Clear emotion',
      saving: 'Saving…',
      saved: 'Saved',
      saveError: 'Could not save emotion.',
      optional: 'Optional · only visible in your notebook.',
      labels: {
        energized: 'Energized',
        steady: 'Steady',
        focused: 'Focused',
        stretched: 'Stretched',
        tired: 'Tired',
        reset: 'Reset',
      },
    },
    needToImprove: 'Need to improve',
    flaggedRecap: (phrase, label) => `Need to improve the ability to ${phrase} (${label})`,
    homework: {
      title: 'Previous homework feedback',
      hint: 'Grade or comment on homework assigned in the previous session.',
      none: 'No previous homework to review.',
      outcome: 'Outcome',
      outcomes: {
        completed: 'Completed',
        partial: 'Partial',
        missing: 'Missing',
      },
      grade: 'Score / grade',
      gradePlaceholder: 'e.g. 8/10',
      comment: 'Comment',
      commentPlaceholder: 'Feedback or a note for next time…',
      save: 'Save homework feedback',
      saving: 'Saving…',
      saved: 'Saved',
      saveError: 'Could not save homework feedback.',
      feedbackLabel: 'Previous homework feedback',
      noFeedback: 'No previous homework feedback yet.',
    },
    exam: {
      title: 'Exam cadence',
      label: 'Exam interval (sessions between exams)',
      hint: 'Set how many sessions should run between exams. Default is 8.',
      intervalUnit: 'sessions',
      sessionsSince: (count) => `${count} session${count === 1 ? '' : 's'} since last exam`,
      due: 'Exam due',
      upcoming: (count) => `Exam in ${count} session${count === 1 ? '' : 's'}`,
      onTrack: 'Exam cadence on track',
      recordExam: 'Record exam',
      resetMilestone: 'Reset counting from today',
      resetHint: 'Counts sessions after today toward the next exam',
      groupDefault: 'Group default',
      studentOverride: 'Student override',
      useGroupDefault: 'Use group default',
      sinceLabel: 'Since last exam',
      examSession: 'Exam session',
      examSessionHint: 'Mark this session as an exam — it resets the exam cadence counter.',
      examTitleLabel: 'Exam title',
      examTitlePlaceholder: 'e.g. Mid-term mock test',
      examBadge: 'Exam',
    },
    topics: {
      title: 'Lesson topics',
      hint: 'Add as many teaching-topic blocks as the session covered.',
      addBlock: 'Add topic block',
      removeBlock: 'Remove',
      blockTitle: 'Title',
      blockTitlePlaceholder: 'e.g. Pronunciation — /ɪk/ sounds',
      focus: 'Focus',
      focusPlaceholder: 'e.g. Short i + final k contrast',
      notes: 'Notes / examples',
      notesPlaceholder: 'Examples or notes for this block…',
      skill: 'Skill',
      cefr: 'CEFR level',
      empty: 'No topic blocks yet — add at least one.',
      primaryLabel: 'Primary topic',
      suggestedTitle: 'Suggested class activities',
      suggestedHint: 'Filtered by CEFR level and skill',
      insert: 'Insert',
      inserted: 'Inserted',
      noSuggestions: 'No suggested activities for this level yet.',
    },
    vocabulary: {
      title: 'Vocabulary bank',
      subtitle: 'Every word and phrase you teach, combined across students and synced to your account.',
      composerTitle: 'Vocabulary taught',
      composerHint: 'Type a word and meaning — past entries autocomplete automatically.',
      placeholder: 'e.g. resilient = able to recover quickly',
      termPlaceholder: 'Word / phrase',
      meaningPlaceholder: 'Meaning',
      examplePlaceholder: 'Example sentence (optional)',
      addItem: 'Add word',
      removeItem: 'Remove',
      suggestionsTitle: 'From your vocabulary bank',
      suggestionsHint: 'Autocomplete from words you already taught',
      noSuggestions: 'No matching words in your bank yet.',
      alreadyTaughtOthers: 'Already taught to other students',
      taughtTo: 'Taught to',
      noStudents: 'Not attached to a student yet',
      detachStudent: 'Detach',
      attachToStudent: 'Attach to this student',
      savedNote: 'Vocabulary is added to the combined bank when you save the session.',
      manager: {
        addEntry: 'Add word',
        editEntry: 'Edit',
        deleteEntry: 'Delete',
        saveEntry: 'Save word',
        saving: 'Saving…',
        saved: 'Saved',
        saveError: 'Could not save this word.',
        cancel: 'Cancel',
        searchPlaceholder: 'Search words, meanings or examples…',
        filterStudent: 'Student',
        filterAllStudents: 'All students',
        empty: 'No matching words found.',
        deleteConfirm: 'Delete this word from the bank?',
        entryCount: (count) => `${count} word${count === 1 ? '' : 's'}`,
        exportPng: 'Export PNG',
        exportPdf: 'Export PDF',
        exportError: 'Could not export the vocabulary bank.',
        exporting: 'Exporting…',
        exportTitle: 'Vocabulary Bank',
        exportedOn: 'Exported',
        detachStudent: 'Detach',
        sessionCount: (count) => `${count} session${count === 1 ? '' : 's'}`,
        fields: {
          term: 'Word / phrase',
          meaning: 'Meaning',
          example: 'Example sentence',
        },
      },
    },
  },
  my: MY_COPY.features,
}
