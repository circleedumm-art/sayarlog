import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { toPng } from 'html-to-image'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from 'recharts'
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Award,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  Download,
  GraduationCap,
  LoaderCircle,
  Minus,
  NotebookPen,
  Pencil,
  Plus,
  School as SchoolIcon,
  Send,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react'
import { BAND_CLASS, getScoreBand } from '../data/cefr'
import { effectiveStudentSource, resolveSchoolTag } from '../data/sources'
import { countTrafficLights } from '../data/subskillChecklists'
import { legacySubskillIdToAssessmentId } from '../lib/assessmentChecklist'
import {
  buildDailyCaption,
  buildProgressCaption,
  buildRangeCaption,
  greenWinChecks,
  greenWins,
  nextFocusFromChecks,
} from '../lib/cues'
import {
  FEATURE_COPY,
  REPORT_COPY,
  SHARE_LANG_LABELS,
  skillLabel,
  subskillLabel,
  type ShareLang,
} from '../lib/i18n'
import { usePreferences } from '../lib/preferences'
import {
  isAttendanceOnly,
  scoredSessions,
  sessionAssessedSkills,
  sessionAttendance,
  sessionOverallPercentage,
  sessionSkillPercentage,
  sessionsForStudent,
  skillAverages,
  skillsForSession,
  sortSessionsAsc,
  sortSessionsDesc,
  summarizeAttendance,
} from '../lib/progress'
import { useData } from '../lib/store'
import { useTheme } from '../lib/theme'
import {
  effectiveHomeworkStatus,
  homeworkFeedbackText,
  pendingHomework,
  reportHomework,
} from '../lib/homework'
import { examPercentage, summarizeExams } from '../lib/exams'
import { computeExamCadence } from '../lib/examCadence'
import { cefrReadiness, trackedSkillDeltas } from '../lib/skillProgress'
import { formatNumber } from '../lib/myanmarDigits'
import { openRangeReportPrintView } from '../lib/rangeReportPrint'
import { hasMyanmarScript, normalizeVocabKey } from '../lib/vocab'
import {
  average,
  classNames,
  formatDate,
  formatRelativeDate,
  formatShortDate,
  todayInputValue,
} from '../lib/utils'
import type { ClassSource, Skill } from '../types'
import { AttendancePill, AttendanceSummaryChips } from '../components/Attendance'
import { Avatar } from '../components/Avatar'
import { ExamTracker } from '../components/ExamTracker'
import { HomeworkTracker } from '../components/HomeworkTracker'
import { SayarCheckLinkGenerator } from '../components/SayarCheckLinkGenerator'
import { ReportCard, type ReportHomeworkItem } from '../components/ReportCards'
import { StudentProfileEditDialog } from '../components/StudentProfileEditDialog'
import { EmptyState } from '../components/EmptyState'
import { LevelBadge } from '../components/LevelBadge'
import { PageLoader } from '../components/PageLoader'
import { PageTransition } from '../components/PageTransition'
import { SessionHistoryRow } from '../components/SessionHistoryRow'
import { SkillIcon } from '../components/SkillIcon'
import { SkillMapCard } from '../components/SkillMapCard'
import { SkillPill } from '../components/SkillPill'
import { SegmentedControl } from '../components/SegmentedControl'
import { SourceBadge } from '../components/SourceBadge'
import { SourceFilterPills } from '../components/SourceFilterPills'
import { StatCard } from '../components/StatCard'
import { TrafficLightCounts } from '../components/TrafficLight'

type TrendFilter = 'All' | Skill
type BannerKind = 'logged' | 'created' | 'updated'
type ExportMode = 'overall' | 'daily' | 'range'

interface TrendPoint {
  label: string
  score: number
  skill: string
  task: string
}

interface TooltipEntry<P> {
  payload?: P
}

function TrendTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: ReadonlyArray<TooltipEntry<TrendPoint>>
}) {
  if (!active || !payload || payload.length === 0) return null
  const point = payload[0]?.payload
  if (!point) return null
  return (
    <div className="glass-strong rounded-xl px-3.5 py-2.5 text-xs">
      <p className="font-semibold text-ink">
        {getScoreBand(point.score).label}{' '}
        <span className="font-normal text-ink-mute">· {point.label}</span>
      </p>
      <p className="mt-0.5 text-ink-soft">{point.skill}</p>
      {point.task ? <p className="mt-0.5 max-w-[220px] text-ink-mute">{point.task}</p> : null}
    </div>
  )
}

export function StudentProfilePage() {
  const { id } = useParams<{ id: string }>()
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const {
    students,
    schools,
    sessions,
    status,
    updateStudent,
    customDiagnostics,
    vocabBank,
    attachVocabStudent,
    detachVocabStudent,
    cloudProfile,
  } = useData()
  const { palette, theme } = useTheme()
  const { chime, myanmarFont, teacherName, schoolTags, motionEnabled, myanmarNumerals } =
    usePreferences()
  const num = (value: number | string) => formatNumber(value, myanmarNumerals)
  const shareCardRef = useRef<HTMLDivElement>(null)

  const [banner, setBanner] = useState<BannerKind | null>(null)
  const [trendFilter, setTrendFilter] = useState<TrendFilter>('All')
  const [historySource, setHistorySource] = useState<'All' | ClassSource>('All')
  const [visibleCount, setVisibleCount] = useState(6)
  const [exportOpen, setExportOpen] = useState(false)
  const [exportOptionsOpen, setExportOptionsOpen] = useState(false)
  const [exportBusy, setExportBusy] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)
  const [includeNotes, setIncludeNotes] = useState(false)
  const [includeFlags, setIncludeFlags] = useState(false)
  const [exportMode, setExportMode] = useState<ExportMode>('overall')
  const [selectedSessionId, setSelectedSessionId] = useState('')
  const [rangeFromId, setRangeFromId] = useState('')
  const [rangeToId, setRangeToId] = useState('')
  const [rangePdfBusy, setRangePdfBusy] = useState(false)
  const [vocabNotice, setVocabNotice] = useState<string | null>(null)
  const [vocabError, setVocabError] = useState<string | null>(null)
  const [vocabBusyId, setVocabBusyId] = useState<string | null>(null)
  const [profileEditOpen, setProfileEditOpen] = useState(false)
  const [shareLang, setShareLang] = useState<ShareLang>('en')
  const [exportScale, setExportScale] = useState<1 | 2>(2)
  const [shareNote, setShareNote] = useState<string | null>(null)
  const [recapCopied, setRecapCopied] = useState(false)
  const [imageCopied, setImageCopied] = useState(false)
  const [showAllSkills, setShowAllSkills] = useState(false)
  const [includeHomework, setIncludeHomework] = useState(false)
  const recapTimer = useRef<number | null>(null)
  const imageTimer = useRef<number | null>(null)

  const flash = (location.state as { logged?: boolean; created?: boolean } | null) ?? null
  const student = students.find((item) => item.id === id)
  const school = student ? schools.find((item) => item.id === student.schoolId) : undefined

  // Reset local view state when switching between students.
  useEffect(() => {
    setBanner(null)
    setTrendFilter('All')
    setHistorySource('All')
    setVisibleCount(6)
    setExportOpen(false)
    setExportOptionsOpen(false)
    setExportError(null)
    setIncludeNotes(false)
    setIncludeFlags(false)
    setExportMode('overall')
    setSelectedSessionId('')
    setRangeFromId('')
    setRangeToId('')
    setRangePdfBusy(false)
    setVocabNotice(null)
    setVocabError(null)
    setVocabBusyId(null)
    setProfileEditOpen(false)
    setShareNote(null)
    setShareLang('en')
    setRecapCopied(false)
    setImageCopied(false)
    setShowAllSkills(false)
    setIncludeHomework(false)
  }, [id])

  // Open the profile editor from a deep link (?edit=profile or ?edit=1).
  useEffect(() => {
    const edit = searchParams.get('edit')
    if (edit === 'profile' || edit === '1') setProfileEditOpen(true)
  }, [searchParams])

  // Open the export modal from a deep link (?export=overall, daily or range).
  useEffect(() => {
    const exportParam = searchParams.get('export')
    if (!exportParam) return
    setExportMode(
      exportParam === 'daily' ? 'daily' : exportParam === 'range' ? 'range' : 'overall',
    )
    setExportOpen(true)
    const next = new URLSearchParams(searchParams)
    next.delete('export')
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams])

  const closeProfileEdit = () => {
    setProfileEditOpen(false)
    if (searchParams.has('edit')) {
      const next = new URLSearchParams(searchParams)
      next.delete('edit')
      setSearchParams(next, { replace: true })
    }
  }

  // Close the progress-card modal with Escape while not rendering.
  useEffect(() => {
    if (!exportOpen) return
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape' && !exportBusy) setExportOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [exportOpen, exportBusy])

  useEffect(
    () => () => {
      if (recapTimer.current) window.clearTimeout(recapTimer.current)
      if (imageTimer.current) window.clearTimeout(imageTimer.current)
    },
    [],
  )

  // Show a one-off success banner after a log / creation redirect, then clear
  // the history state so a refresh does not replay it.
  useEffect(() => {
    if (!flash) return
    if (flash.logged) setBanner('logged')
    else if (flash.created) setBanner('created')
    navigate(location.pathname, { replace: true, state: null })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flash?.logged, flash?.created])

  const ownSessions = useMemo(
    () => sortSessionsDesc(sessionsForStudent(sessions, id ?? '')),
    [sessions, id],
  )
  const scored = useMemo(() => scoredSessions(ownSessions), [ownSessions])
  const ownAsc = useMemo(() => sortSessionsAsc(scored), [scored])
  const chronologicalSessions = useMemo(() => sortSessionsAsc(ownSessions), [ownSessions])
  const skillStats = useMemo(() => skillAverages(ownSessions), [ownSessions])
  const attendance = useMemo(() => summarizeAttendance(ownSessions), [ownSessions])

  const averageScore = useMemo(
    () =>
      scored.length > 0
        ? Math.round(average(scored.map((item) => sessionOverallPercentage(item))))
        : null,
    [scored],
  )
  const latest = scored[0] ?? null
  const totalMinutes = useMemo(
    () =>
      scored.reduce(
        (sum, item) => sum + (isAttendanceOnly(item) ? 0 : item.durationMin),
        0,
      ),
    [scored],
  )

  const clockCounts = useMemo(
    () => countTrafficLights(scored.flatMap((session) => session.subskillChecks ?? [])),
    [scored],
  )

  const rankedSkills = useMemo(
    () =>
      skillStats
        .filter((item): item is typeof item & { average: number } => item.average !== null)
        .sort((a, b) => b.average - a.average),
    [skillStats],
  )
  const strongest = rankedSkills[0] ?? null
  const focus = rankedSkills[rankedSkills.length - 1] ?? null

  const availableSkills = useMemo(
    () => skillStats.filter((item) => item.count > 0).map((item) => item.skill),
    [skillStats],
  )

  const effectiveTrendFilter: TrendFilter =
    trendFilter === 'All' || availableSkills.includes(trendFilter) ? trendFilter : 'All'

  const trendData = useMemo<TrendPoint[]>(() => {
    if (effectiveTrendFilter === 'All') {
      return ownAsc.map((item) => ({
        label: formatShortDate(item.date),
        score: sessionOverallPercentage(item),
        skill: skillsForSession(item).join(' + '),
        task: item.lessonTopic || item.task || '',
      }))
    }
    return ownAsc.flatMap((item) => {
      const percentage = sessionSkillPercentage(item, effectiveTrendFilter)
      if (percentage === null) return []
      return [
        {
          label: formatShortDate(item.date),
          score: percentage,
          skill: effectiveTrendFilter,
          task: item.lessonTopic || item.task || '',
        },
      ]
    })
  }, [ownAsc, effectiveTrendFilter])

  // Session-history source filter options come from the sources actually used.
  const historySources = useMemo<ClassSource[]>(() => {
    const present = new Set<ClassSource>()
    ownSessions.forEach((session) => present.add(session.source))
    return [...present]
  }, [ownSessions])

  const historySourceCounts = useMemo(() => {
    const counts: Record<string, number> = { All: ownSessions.length }
    ownSessions.forEach((session) => {
      counts[session.source] = (counts[session.source] ?? 0) + 1
    })
    return counts
  }, [ownSessions])

  const activeHistorySource: 'All' | ClassSource =
    historySource !== 'All' && historySources.includes(historySource) ? historySource : 'All'

  const filteredSessions = useMemo(
    () =>
      activeHistorySource === 'All'
        ? ownSessions
        : ownSessions.filter((session) => session.source === activeHistorySource),
    [ownSessions, activeHistorySource],
  )

  const lastLessonTopic = useMemo(
    () => {
      const session = ownSessions.find(
        (item) => item.lessonTopic || (item.topicBlocks && item.topicBlocks.length > 0),
      )
      if (!session) return undefined
      return (
        session.lessonTopic ||
        session.topicBlocks
          ?.map((block) => block.title || block.focus)
          .filter(Boolean)
          .join(' · ')
      )
    },
    [ownSessions],
  )

  // Share-card content: green wins across scored sessions and the next focus.
  const topGreenWins = useMemo(
    () =>
      greenWins(
        scored.flatMap((session) => session.subskillChecks ?? []),
        5,
      ),
    [scored],
  )

  const nextClassFocus = useMemo(() => {
    const cueFocus = nextFocusFromChecks(latest?.subskillChecks ?? [])
    if (cueFocus) return cueFocus
    const weakest = [...rankedSkills].reverse()[0]
    return weakest ? weakest.skill : null
  }, [latest, rankedSkills])

  // Share card shows ONLY skills that have actually been assessed.
  const assessedSkills = useMemo(
    () =>
      skillStats.filter(
        (stat): stat is typeof stat & { average: number } => stat.average !== null,
      ),
    [skillStats],
  )

  // Recent scored sessions for the progress visual chart on the share card.
  const recentTrend = useMemo(
    () =>
      ownAsc.slice(-8).map((item) => ({
        label: formatShortDate(item.date),
        score: sessionOverallPercentage(item),
      })),
    [ownAsc],
  )

  // Localised green-win labels for the Burmese share card.
  const topGreenWinDisplays = useMemo(
    () =>
      shareLang === 'en'
        ? topGreenWins
        : greenWinChecks(
            scored.flatMap((session) => session.subskillChecks ?? []),
            'my',
            5,
          ).map((win) => win.display),
    [scored, shareLang, topGreenWins],
  )

  const localisedNextFocus = useMemo(() => {
    if (shareLang === 'en') return nextClassFocus
    const weakCheck = nextFocusFromChecks(latest?.subskillChecks ?? [])
    if (weakCheck) return subskillLabel(weakCheck, 'my')
    const weakest = [...rankedSkills].reverse()[0]
    return weakest ? skillLabel(weakest.skill, 'my') : null
  }, [shareLang, nextClassFocus, latest, rankedSkills])

  const reportCopy = REPORT_COPY[shareLang]
  const shareFontStack =
    shareLang === 'my' && myanmarFont
      ? `"${myanmarFont}", ${reportCopy.fontStack}`
      : reportCopy.fontStack

  // Selected session for the Daily Session Report Card (defaults to newest).
  const dailySession = useMemo(
    () => ownSessions.find((session) => session.id === selectedSessionId) ?? ownSessions[0] ?? null,
    [ownSessions, selectedSessionId],
  )
  const dailyAssessedSkills = useMemo(
    () => (dailySession ? sessionAssessedSkills(dailySession) : []),
    [dailySession],
  )
  const dailyWins = useMemo(
    () =>
      dailySession
        ? greenWinChecks(dailySession.subskillChecks ?? [], shareLang, 4).map((win) => win.display)
        : [],
    [dailySession, shareLang],
  )

  // Session-range report: pick a start and end session; chronological order is
  // enforced automatically even when the teacher picks the endpoints reversed.
  const rangeBounds = useMemo(() => {
    if (chronologicalSessions.length === 0) {
      return { fromId: '', toId: '', sessions: [] as typeof chronologicalSessions }
    }
    const fromIndex = chronologicalSessions.findIndex((session) => session.id === rangeFromId)
    const toIndex = chronologicalSessions.findIndex((session) => session.id === rangeToId)
    let start = fromIndex >= 0 ? fromIndex : 0
    let end = toIndex >= 0 ? toIndex : chronologicalSessions.length - 1
    if (start > end) {
      const swapped = start
      start = end
      end = swapped
    }
    return {
      fromId: chronologicalSessions[start].id,
      toId: chronologicalSessions[end].id,
      sessions: chronologicalSessions.slice(start, end + 1),
    }
  }, [chronologicalSessions, rangeFromId, rangeToId])
  const rangeSessions = rangeBounds.sessions

  const rangeScored = useMemo(() => scoredSessions(rangeSessions), [rangeSessions])
  const rangeSkillStats = useMemo(() => skillAverages(rangeSessions), [rangeSessions])
  const rangeAssessedSkills = useMemo(
    () =>
      rangeSkillStats.filter(
        (stat): stat is typeof stat & { average: number } => stat.average !== null,
      ),
    [rangeSkillStats],
  )
  const rangeRankedSkills = useMemo(
    () =>
      rangeSkillStats
        .filter((item): item is typeof item & { average: number } => item.average !== null)
        .sort((a, b) => b.average - a.average),
    [rangeSkillStats],
  )
  const rangeStrongest = rangeRankedSkills[0] ?? null
  const rangeLatest = rangeScored[rangeScored.length - 1] ?? null
  const rangeAttendance = useMemo(() => summarizeAttendance(rangeSessions), [rangeSessions])
  const rangeTotalMinutes = useMemo(
    () => rangeScored.reduce((sum, item) => sum + (isAttendanceOnly(item) ? 0 : item.durationMin), 0),
    [rangeScored],
  )
  const rangeTrend = useMemo(
    () =>
      rangeScored.slice(-8).map((item) => ({
        label: formatShortDate(item.date),
        score: sessionOverallPercentage(item),
      })),
    [rangeScored],
  )
  const rangeWins = useMemo(
    () =>
      greenWinChecks(
        rangeScored.flatMap((session) => session.subskillChecks ?? []),
        shareLang,
        5,
      ).map((win) => win.display),
    [rangeScored, shareLang],
  )
  const rangeTarget = useMemo(() => {
    const weakCheck = nextFocusFromChecks(rangeLatest?.subskillChecks ?? [])
    if (weakCheck) return shareLang === 'en' ? weakCheck : subskillLabel(weakCheck, 'my')
    const weakest = [...rangeRankedSkills].reverse()[0]
    if (!weakest) return null
    return shareLang === 'en' ? weakest.skill : skillLabel(weakest.skill, 'my')
  }, [rangeLatest, rangeRankedSkills, shareLang])
  const rangeFlaggedErrors = useMemo(() => {
    const flags = new Set<string>()
    rangeSessions.forEach((session) =>
      (session.flaggedErrors ?? []).forEach((flag) => flags.add(flag)),
    )
    return [...flags]
  }, [rangeSessions])
  const rangeSelectedSubskills = useMemo(() => {
    const seen = new Set<string>()
    const ids: string[] = []
    rangeSessions.forEach((session) => {
      const raw = session.selectedSubskills?.length
        ? session.selectedSubskills
        : (session.subskillChecks ?? []).map((check) => check.id)
      raw.forEach((id) => {
        const canonical = legacySubskillIdToAssessmentId(id) ?? id
        if (seen.has(canonical)) return
        seen.add(canonical)
        ids.push(canonical)
      })
    })
    return ids
  }, [rangeSessions])
  const rangeFlaggedDiagnostics = useMemo(() => {
    const flags = new Set<string>()
    rangeSessions.forEach((session) =>
      (session.flaggedDiagnosticIds ?? []).forEach((id) => flags.add(id)),
    )
    return [...flags]
  }, [rangeSessions])
  const rangeDateLabel =
    rangeSessions.length > 0
      ? rangeSessions[0].date === rangeSessions[rangeSessions.length - 1].date
        ? formatDate(rangeSessions[0].date)
        : `${formatDate(rangeSessions[0].date)} → ${formatDate(rangeSessions[rangeSessions.length - 1].date)}`
      : ''
  const rangeVocabulary = useMemo(() => {
    const seen = new Set<string>()
    const items: Array<{ term: string; meaning: string; example?: string }> = []
    ;[...rangeSessions].reverse().forEach((session) => {
      ;(session.vocabulary ?? []).forEach((item) => {
        const term = item.term.replace(/\s+/g, ' ').trim()
        if (!term) return
        const key = normalizeVocabKey(term)
        if (seen.has(key)) return
        seen.add(key)
        const meaning = item.meaning.replace(/\s+/g, ' ').trim()
        const example = item.example?.replace(/\s+/g, ' ').trim()
        items.push({ term, meaning, ...(example ? { example } : {}) })
      })
    })
    return items
  }, [rangeSessions])
  const rangeHomeworkNotes = useMemo(() => {
    const byId = new Map((student?.homework ?? []).map((item) => [item.id, item]))
    return [...rangeSessions].reverse().flatMap((session) => {
      const linked = session.linkedHomeworkId ? byId.get(session.linkedHomeworkId) : undefined
      const linkedTitle =
        linked && linked.deleted !== true ? linked.title.trim() : ''
      const note = (session.homeworkNote ?? '').trim() || linkedTitle
      if (!note) return []
      return [{ id: session.id, dateLabel: formatDate(session.date), note }]
    })
  }, [rangeSessions, student?.homework])
  const rangeNotes = useMemo(
    () =>
      [...rangeSessions]
        .reverse()
        .flatMap((session) => {
          const note = (session.notes ?? '').trim()
          return note ? [`${formatDate(session.date)} — ${note}`] : []
        })
        .join('\n\n'),
    [rangeSessions],
  )
  const studentVocabulary = useMemo(
    () =>
      vocabBank
        .filter((entry) => (entry.studentIds ?? []).includes(student?.id ?? ''))
        .sort((a, b) => a.term.localeCompare(b.term)),
    [vocabBank, student?.id],
  )
  const attachableVocabulary = useMemo(
    () =>
      vocabBank
        .filter((entry) => !(entry.studentIds ?? []).includes(student?.id ?? ''))
        .sort((a, b) => a.term.localeCompare(b.term)),
    [vocabBank, student?.id],
  )

  const overallFlaggedErrors = useMemo(() => {
    const flags = new Set<string>()
    scored.forEach((session) => (session.flaggedErrors ?? []).forEach((flag) => flags.add(flag)))
    return [...flags]
  }, [scored])

  const overallSelectedSubskills = useMemo(() => {
    const seen = new Set<string>()
    const ids: string[] = []
    scored.forEach((session) => {
      const raw = session.selectedSubskills?.length
        ? session.selectedSubskills
        : (session.subskillChecks ?? []).map((check) => check.id)
      raw.forEach((id) => {
        const canonical = legacySubskillIdToAssessmentId(id) ?? id
        if (seen.has(canonical)) return
        seen.add(canonical)
        ids.push(canonical)
      })
    })
    return ids
  }, [scored])

  const overallFlaggedDiagnostics = useMemo(() => {
    const flags = new Set<string>()
    scored.forEach((session) =>
      (session.flaggedDiagnosticIds ?? []).forEach((id) => flags.add(id)),
    )
    return [...flags]
  }, [scored])

  const dailySelectedSubskills = useMemo(() => {
    if (!dailySession) return []
    const raw = dailySession.selectedSubskills?.length
      ? dailySession.selectedSubskills
      : (dailySession.subskillChecks ?? []).map((check) => check.id)
    const seen = new Set<string>()
    return raw.flatMap((id) => {
      const canonical = legacySubskillIdToAssessmentId(id) ?? id
      if (seen.has(canonical)) return []
      seen.add(canonical)
      return [canonical]
    })
  }, [dailySession])

  const reportTarget =
    shareLang === 'en'
      ? nextClassFocus
      : (localisedNextFocus ?? nextClassFocus)

  const dailyTopic = dailySession ? dailySession.lessonTopic || dailySession.task || '' : ''
  const dailyNextCue = dailySession?.nextClassCue ?? null
  const dailyHomework = dailySession?.homeworkNote ?? ''
  const dailyAttendance = dailySession ? sessionAttendance(dailySession) : 'present'

  const todayIso = todayInputValue()
  const visibleSkillStats = showAllSkills
    ? skillStats
    : skillStats.filter((stat) => stat.average !== null)
  const untrackedSkillCount = skillStats.length - assessedSkills.length
  const trackedDeltas = useMemo(() => trackedSkillDeltas(ownSessions), [ownSessions])
  const readiness = useMemo(
    () => (student ? cefrReadiness(student, sessions, student.exams) : null),
    [student, sessions],
  )
  const examSummary = useMemo(
    () =>
      student ? summarizeExams(student.exams, student.targetLevel) : null,
    [student],
  )
  const examCadence = useMemo(
    () => (student ? computeExamCadence(student, school, sessions) : null),
    [student, school, sessions],
  )
  const pendingHomeworkCount = useMemo(
    () => (student ? pendingHomework(student.homework, todayIso).length : 0),
    [student, todayIso],
  )
  const reportHomeworkItems = useMemo<ReportHomeworkItem[]>(
    () =>
      reportHomework(student?.homework, todayIso, 4).map((record) => ({
        id: record.id,
        title: record.title,
        dueDate: formatDate(record.dueDate),
        status: effectiveHomeworkStatus(record, todayIso),
        feedback: homeworkFeedbackText(record, shareLang) || undefined,
      })),
    [student?.homework, todayIso, shareLang],
  )

  // Ready-to-paste Telegram caption for the currently selected card.
  const reportCaption = useMemo(() => {
    if (exportMode === 'overall') {
      return buildProgressCaption({
        studentName: student?.name ?? 'Student',
        level: student?.level ?? 'A1.1',
        targetLevel: student?.targetLevel ?? 'A1.1',
        strengths: topGreenWinDisplays,
        target: reportTarget,
        lang: shareLang,
      })
    }
    if (exportMode === 'range') {
      return buildRangeCaption({
        studentName: student?.name ?? 'Student',
        level: student?.level ?? 'A1.1',
        targetLevel: student?.targetLevel ?? 'A1.1',
        period: rangeDateLabel || formatDate(todayInputValue()),
        sessionsCount: rangeSessions.length,
        strengths: rangeWins,
        target: rangeTarget,
        lang: shareLang,
      })
    }
    return buildDailyCaption({
      studentName: student?.name ?? 'Student',
      date: dailySession ? formatDate(dailySession.date) : formatDate(todayInputValue()),
      topic: dailyTopic || null,
      attendance: dailyAttendance,
      durationMin: dailySession?.durationMin ?? 0,
      skills: dailyAssessedSkills,
      wins: dailyWins,
      homework: dailyHomework || null,
      nextCue: dailyNextCue,
      lang: shareLang,
    })
  }, [
    exportMode,
    student,
    topGreenWinDisplays,
    reportTarget,
    shareLang,
    dailySession,
    dailyTopic,
    dailyAttendance,
    dailyAssessedSkills,
    dailyWins,
    dailyHomework,
    dailyNextCue,
    rangeDateLabel,
    rangeSessions.length,
    rangeWins,
    rangeTarget,
  ])

  const shareFileName = () => {
    const slug = (student?.name ?? '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
    const suffix =
      exportMode === 'daily' && dailySession
        ? dailySession.date
        : exportMode === 'range' && rangeSessions.length > 0
          ? `${rangeSessions[0].date}-to-${rangeSessions[rangeSessions.length - 1].date}`
          : todayInputValue()
    const kind =
      exportMode === 'daily' ? 'session' : exportMode === 'range' ? 'range' : 'progress'
    return `sayarlog-${slug || 'student'}-${kind}-${suffix}-${exportScale}x.png`
  }

  const renderShareCard = async (pixelRatio: 1 | 2 = exportScale): Promise<string> => {
    const node = shareCardRef.current
    if (!node) throw new Error('The report card is not ready yet.')
    return toPng(node, {
      cacheBust: true,
      pixelRatio,
      backgroundColor: '#f7f2ea',
    })
  }

  const downloadDataUrl = (dataUrl: string, fileName: string) => {
    const link = document.createElement('a')
    link.download = fileName
    link.href = dataUrl
    document.body.appendChild(link)
    link.click()
    link.remove()
  }

  const openExportModal = () => {
    setExportError(null)
    setShareNote(null)
    setRecapCopied(false)
    setImageCopied(false)
    setExportOptionsOpen(false)
    setExportMode('overall')
    setSelectedSessionId(ownSessions[0]?.id ?? '')
    setRangeFromId(chronologicalSessions[0]?.id ?? '')
    setRangeToId(chronologicalSessions[chronologicalSessions.length - 1]?.id ?? '')
    setExportOpen(true)
  }

  const closeExportModal = () => {
    if (exportBusy) return
    setExportOpen(false)
    setExportOptionsOpen(false)
    setExportError(null)
    setShareNote(null)
    setRecapCopied(false)
    setImageCopied(false)
  }

  const handleDownloadPng = async () => {
    if (exportBusy || !student) return
    setExportBusy(true)
    setExportError(null)
    setShareNote(null)
    try {
      const dataUrl = await renderShareCard()
      downloadDataUrl(dataUrl, shareFileName())
      setShareNote('PNG report card downloaded — attach it to Telegram or share it anywhere.')
      chime('success')
    } catch (error) {
      console.error('SayarLog: could not export the progress card.', error)
      setExportError('Could not create the PNG in this browser. Please try again.')
      chime('error')
    } finally {
      setExportBusy(false)
    }
  }

  const handleSendTelegram = async () => {
    if (exportBusy || !student) return
    setExportBusy(true)
    setExportError(null)
    setShareNote(null)

    // Detect direct file sharing synchronously so the fallback Telegram tab can
    // be opened inside the click gesture (avoids pop-up blockers).
    let supportsFileShare = false
    try {
      const probe = new File([''], 'probe.png', { type: 'image/png' })
      supportsFileShare =
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [probe] })
    } catch {
      supportsFileShare = false
    }
    const telegramTab = supportsFileShare
      ? null
      : window.open('about:blank', '_blank')

    try {
      const dataUrl = await renderShareCard()
      const fileName = shareFileName()
      if (supportsFileShare) {
        const blob = await (await fetch(dataUrl)).blob()
        const file = new File([blob], fileName, { type: 'image/png' })
        try {
          await navigator.share({
            files: [file],
            title: `${student.name} — SayarLog ${
              exportMode === 'daily' ? 'session report' : 'progress report'
            }`,
            text: reportCaption,
          })
          setShareNote('Report card shared via your device’s share sheet.')
          chime('success')
        } catch (error) {
          if ((error as DOMException | undefined)?.name === 'AbortError') {
            setShareNote('Sharing cancelled — nothing was sent.')
          } else {
            throw error
          }
        }
        return
      }

      downloadDataUrl(dataUrl, fileName)
      const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(
        window.location.origin,
      )}&text=${encodeURIComponent(reportCaption)}`
      if (telegramTab) {
        try {
          telegramTab.opener = null
        } catch {
          /* ignore */
        }
        telegramTab.location.href = shareUrl
        setShareNote(
          'PNG downloaded. Attach it in Telegram — the caption is pre-filled for you.',
        )
      } else {
        const opened = window.open(shareUrl, '_blank', 'noopener,noreferrer')
        setShareNote(
          opened
            ? 'PNG downloaded. Attach it in Telegram — the caption is pre-filled for you.'
            : 'PNG downloaded. Pop-ups were blocked, so open Telegram yourself, attach the PNG and paste the caption.',
        )
      }
      chime('success')
    } catch (error) {
      if (telegramTab) telegramTab.close()
      console.error('SayarLog: could not send the progress card to Telegram.', error)
      setExportError('Could not prepare the PNG for Telegram. Please try again.')
      chime('error')
    } finally {
      setExportBusy(false)
    }
  }

  const handleCopyRecap = async () => {
    setExportError(null)
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(reportCaption)
      } else {
        const area = document.createElement('textarea')
        area.value = reportCaption
        area.setAttribute('readonly', '')
        area.style.position = 'fixed'
        area.style.opacity = '0'
        document.body.appendChild(area)
        area.select()
        const copied = document.execCommand('copy')
        area.remove()
        if (!copied) throw new Error('Copy command was rejected.')
      }
      setRecapCopied(true)
      setImageCopied(false)
      if (recapTimer.current) window.clearTimeout(recapTimer.current)
      recapTimer.current = window.setTimeout(() => setRecapCopied(false), 2400)
      chime('success')
    } catch (error) {
      console.error('SayarLog: could not copy the Telegram caption.', error)
      setExportError('Could not copy to the clipboard. Please try again.')
      chime('error')
    }
  }

  /**
   * Render the card and place the PNG directly on the clipboard.
   * Falls back to a normal download when the async clipboard image API is
   * unsupported or blocked by the browser, so the fallback always yields a
   * usable image with a clear status note.
   */
  const handleCopyImage = async () => {
    if (exportBusy || !student) return
    setExportBusy(true)
    setExportError(null)
    setShareNote(null)
    let dataUrl: string | null = null
    try {
      dataUrl = await renderShareCard()
      const canCopyImage =
        typeof ClipboardItem !== 'undefined' &&
        typeof navigator.clipboard?.write === 'function'
      if (!canCopyImage) throw new Error('Clipboard image API unavailable.')
      const blob = await (await fetch(dataUrl)).blob()
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      setImageCopied(true)
      setRecapCopied(false)
      setShareNote('Report card image copied — paste it into Telegram, Docs or a chat.')
      if (imageTimer.current) window.clearTimeout(imageTimer.current)
      imageTimer.current = window.setTimeout(() => setImageCopied(false), 2400)
      chime('success')
    } catch (error) {
      console.error('SayarLog: could not copy the report card image.', error)
      if (dataUrl) {
        downloadDataUrl(dataUrl, shareFileName())
        setShareNote(
          'Clipboard image copy is not available in this browser — the PNG was downloaded instead.',
        )
        chime('success')
      } else {
        setExportError('Could not create the PNG to copy. Please try Download PNG.')
        chime('error')
      }
    } finally {
      setExportBusy(false)
    }
  }

  if (status === 'loading') {
    return <PageLoader label="Loading student profile…" />
  }

  if (!student) {
    return (
      <PageTransition>
        <EmptyState
          icon={NotebookPen}
          title="Student not found"
          description="This learner may have been removed, or the link points to an older record."
          action={
            <Link to="/" className="btn btn-primary">
              <ArrowLeft size={15} aria-hidden="true" />
              Back to dashboard
            </Link>
          }
        />
      </PageTransition>
    )
  }

  const firstName = student.name.split(' ')[0] ?? student.name
  const overallBand = averageScore === null ? null : getScoreBand(averageScore)
  const latestOverall = latest ? sessionOverallPercentage(latest) : null
  const latestBand = latestOverall === null ? null : getScoreBand(latestOverall)
  const visibleSessions = filteredSessions.slice(0, visibleCount)
  const trendGradientId = `sayar-trend-${theme}`
  const studentSource = effectiveStudentSource(student, school)
  const focusSkills = student.focusSkills ?? []
  const schedule = student.schedule || school?.schedule
  const timezone = student.scheduleTimezone || school?.timezone
  const recentAttendance = ownSessions.slice(0, 5)
  const activeHistoryTag =
    activeHistorySource === 'All' ? null : resolveSchoolTag(activeHistorySource, schoolTags)
  const historyNotesAvailable =
    exportMode === 'overall'
      ? Boolean(student.notes)
      : exportMode === 'daily'
        ? Boolean(dailySession?.notes ?? student.notes)
        : Boolean(rangeNotes)
  const activeFlagList =
    exportMode === 'overall'
      ? overallFlaggedErrors
      : exportMode === 'daily'
        ? (dailySession?.flaggedErrors ?? [])
        : rangeFlaggedErrors

  const handleDownloadRangePdf = () => {
    if (rangePdfBusy) return
    if (rangeSessions.length === 0) {
      setExportError(reportCopy.range.empty)
      chime('error')
      return
    }
    setRangePdfBusy(true)
    setExportError(null)
    setShareNote(null)
    try {
      openRangeReportPrintView({
        student,
        groupName: school?.name,
        tagLabel: resolveSchoolTag(studentSource, schoolTags).label,
        lang: shareLang,
        teacherName,
        honorific: cloudProfile?.honorific,
        myanmarNumerals,
        dateLabel: rangeDateLabel,
        sessionsCount: rangeSessions.length,
        totalMinutes: rangeTotalMinutes,
        attendanceRate: rangeAttendance.rate,
        assessedSkills: rangeAssessedSkills.map((stat) => ({
          skill: stat.skill,
          average: Math.round(stat.average),
        })),
        strongest: rangeStrongest
          ? { skill: rangeStrongest.skill, average: Math.round(rangeStrongest.average) }
          : null,
        trend: rangeTrend,
        strengths: rangeWins,
        target: rangeTarget,
        sessions: rangeSessions.map((session) => ({
          id: session.id,
          dateLabel: formatDate(session.date),
          topic:
            session.lessonTopic ||
            session.task ||
            session.topicBlocks
              ?.map((block) => block.title || block.focus)
              .filter(Boolean)
              .join(' · ') ||
            '',
          durationMin: session.durationMin,
          attendance: sessionAttendance(session),
          isExam: session.isExam,
          examTitle: session.examTitle,
          skills: sessionAssessedSkills(session).map((item) => ({
            skill: item.skill,
            percentage: item.percentage,
          })),
        })),
        vocabulary: rangeVocabulary,
        homeworkNotes: rangeHomeworkNotes,
        notes: rangeNotes,
        flaggedErrors: rangeFlaggedErrors,
        selectedSubskills: rangeSelectedSubskills,
        flaggedDiagnosticIds: rangeFlaggedDiagnostics,
        customDiagnostics,
        includeNotes: includeNotes && Boolean(rangeNotes),
        includeFlags,
        origin: window.location.origin,
      })
      setShareNote(reportCopy.range.pdfOpened)
      chime('success')
    } catch (error) {
      console.error('SayarLog: could not open the range report PDF view.', error)
      setExportError(reportCopy.range.exportPdfError)
      chime('error')
    } finally {
      setRangePdfBusy(false)
    }
  }

  const handleAttachVocabulary = async (entryId: string) => {
    if (!entryId || vocabBusyId) return
    setVocabError(null)
    setVocabNotice(null)
    setVocabBusyId(entryId)
    try {
      await attachVocabStudent(entryId, student.id)
      setVocabNotice(FEATURE_COPY.en.vocabulary.manager.saved)
    } catch (error) {
      setVocabError(
        error instanceof Error
          ? error.message
          : FEATURE_COPY.en.vocabulary.manager.saveError,
      )
    } finally {
      setVocabBusyId(null)
    }
  }

  const handleDetachVocabulary = async (entryId: string) => {
    if (vocabBusyId) return
    setVocabError(null)
    setVocabNotice(null)
    setVocabBusyId(entryId)
    try {
      await detachVocabStudent(entryId, student.id)
      setVocabNotice(FEATURE_COPY.en.vocabulary.manager.saved)
    } catch (error) {
      setVocabError(
        error instanceof Error
          ? error.message
          : FEATURE_COPY.en.vocabulary.manager.saveError,
      )
    } finally {
      setVocabBusyId(null)
    }
  }

  return (
    <PageTransition className="density-stack">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 self-start rounded-full text-[13px] font-medium text-ink-soft transition-colors hover:text-ink"
      >
        <ArrowLeft size={15} aria-hidden="true" />
        Back to dashboard
      </Link>

      <AnimatePresence>
        {banner ? (
          <motion.div
            role="status"
            initial={motionEnabled ? { opacity: 0, y: -8, height: 0 } : false}
            animate={{ opacity: 1, y: 0, height: 'auto' }}
            exit={motionEnabled ? { opacity: 0, y: -8, height: 0 } : { opacity: 0 }}
            transition={{ duration: motionEnabled ? 0.2 : 0, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <div className="glass flex items-start gap-3 rounded-2xl border-sage-strong/40 px-4 py-3 text-[13px] text-ink-soft">
              <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-sage-strong" aria-hidden="true" />
              <p className="flex-1 leading-relaxed">
                {banner === 'logged'
                  ? `Session saved and added to ${firstName}'s log.`
                  : banner === 'updated'
                    ? `${firstName}'s profile was updated.`
                    : `${student.name} was added to ${school?.name ?? 'SayarLog'}.`}
              </p>
              <button
                type="button"
                onClick={() => setBanner(null)}
                aria-label="Dismiss message"
                className="-m-1 rounded-full p-1 text-ink-mute transition-colors hover:bg-sage-soft hover:text-ink"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Profile header */}
      <section className="glass relative overflow-hidden rounded-[28px] p-5 sm:p-7">
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start sm:gap-5">
            <Avatar name={student.name} size="xl" />
            <div className="min-w-0">
              <h1 className="font-display text-[clamp(1.7rem,3.2vw,2.15rem)] font-medium leading-[1.06] tracking-[-0.02em] text-ink">
                {student.name}
              </h1>
              {student.nameMy ? (
                <p lang="my" className="mt-1 font-myanmar text-[15px] leading-snug text-ink-soft">
                  {student.nameMy}
                </p>
              ) : null}

              <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                {student.studentCode ? (
                  <span className="chip" title="SayarCheck student ID">
                    <span className="text-ink-mute">ID</span>
                    <span className="font-mono tracking-[0.04em]">{student.studentCode}</span>
                  </span>
                ) : null}
                <SourceBadge source={studentSource} />
                <span className="accent-pill">
                  <SchoolIcon size={12} aria-hidden="true" />
                  {school?.name ?? 'No group'}
                </span>
                <span className="chip">
                  <CalendarDays size={12} aria-hidden="true" />
                  Joined {formatDate(student.joinedAt)}
                </span>
                {schedule ? (
                  <span className="chip">
                    <Clock size={12} aria-hidden="true" />
                    {schedule}
                  </span>
                ) : null}
                {timezone ? (
                  <span className="chip">
                    <Sparkles size={12} aria-hidden="true" />
                    {timezone}
                  </span>
                ) : null}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-ink-mute">
                <span>Current</span>
                <LevelBadge level={student.level} />
                <ArrowRight size={14} className="text-ink-mute" aria-hidden="true" />
                <span>Target</span>
                <LevelBadge level={student.targetLevel} className="opacity-85" />
                <span className="ml-1 flex items-center gap-1 normal-case tracking-normal">
                  <GraduationCap size={13} aria-hidden="true" />
                  CEFR pathway
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {examSummary?.latest ? (
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-input px-2.5 py-1 text-[11px] text-ink-soft"
                    title={`${examSummary.latest.name} · ${formatDate(examSummary.latest.date)}`}
                  >
                    <GraduationCap size={12} className="text-sage-strong" aria-hidden="true" />
                    <span className={`band ${BAND_CLASS[getScoreBand(examPercentage(examSummary.latest)).key]}`}>
                      {getScoreBand(examPercentage(examSummary.latest)).label}
                    </span>
                    <span className="text-ink-mute">
                      latest exam · {examSummary.latest.cefrTag}
                    </span>
                    {examSummary.delta !== null ? (
                      <span
                        className={classNames(
                          'inline-flex items-center gap-0.5 font-medium tabular-nums',
                          examSummary.delta > 0
                            ? 'text-sage-strong'
                            : examSummary.delta < 0
                              ? 'text-danger'
                              : 'text-ink-mute',
                        )}
                      >
                        {examSummary.delta > 0 ? (
                          <ArrowUpRight size={11} aria-hidden="true" />
                        ) : examSummary.delta < 0 ? (
                          <ArrowDownRight size={11} aria-hidden="true" />
                        ) : (
                          <Minus size={11} aria-hidden="true" />
                        )}
                        {examSummary.delta > 0 ? '+' : ''}
                        {examSummary.delta}
                      </span>
                    ) : null}
                  </span>
                ) : null}
                {pendingHomeworkCount > 0 ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber/40 bg-amber-soft px-2.5 py-1 text-[11px] font-medium text-amber">
                    <NotebookPen size={12} aria-hidden="true" />
                    {pendingHomeworkCount} pending homework
                  </span>
                ) : null}
                {readiness ? (
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-input px-2.5 py-1 text-[11px] text-ink-soft"
                    title={`${student.level} → ${student.targetLevel} · ${readiness.detail}`}
                  >
                    <GraduationCap size={12} className="text-sage-strong" aria-hidden="true" />
                    <span>{readiness.label}</span>
                  </span>
                ) : null}
              </div>

              {focusSkills.length > 0 ? (
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-mute">
                    Focus skills
                  </span>
                  {focusSkills.map((skill) => (
                    <SkillPill key={skill} skill={skill} />
                  ))}
                </div>
              ) : null}

              {student.age || student.occupation || student.learningGoal ? (
                <dl className="mt-4 grid gap-2 text-[12px] sm:grid-cols-3">
                  {student.age ? (
                    <div className="rounded-xl border border-line bg-input px-3 py-2">
                      <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-mute">
                        Age
                      </dt>
                      <dd className="mt-0.5 text-ink-soft">{student.age}</dd>
                    </div>
                  ) : null}
                  {student.occupation ? (
                    <div className="rounded-xl border border-line bg-input px-3 py-2">
                      <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-mute">
                        Occupation / study
                      </dt>
                      <dd className="mt-0.5 text-ink-soft">{student.occupation}</dd>
                    </div>
                  ) : null}
                  {student.learningGoal ? (
                    <div className="rounded-xl border border-line bg-input px-3 py-2">
                      <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-mute">
                        Learning goal
                      </dt>
                      <dd className="mt-0.5 text-ink-soft">{student.learningGoal}</dd>
                    </div>
                  ) : null}
                </dl>
              ) : null}
            </div>
          </div>

          <div className="flex flex-col gap-2 lg:shrink-0 lg:items-end">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setProfileEditOpen(true)}
                className="btn btn-soft flex-1 sm:flex-none"
              >
                <Pencil size={14} aria-hidden="true" />
                Edit profile
              </button>
              <button
                type="button"
                onClick={openExportModal}
                className="btn btn-soft flex-1 sm:flex-none"
              >
                <Download size={15} aria-hidden="true" />
                Export PNG
              </button>
              <SayarCheckLinkGenerator
                student={student}
                className="flex-1 px-3.5 py-2 text-[12.5px] sm:flex-none"
              />
              <Link to={`/log?student=${student.id}`} className="btn btn-primary flex-1 sm:flex-none">
                <Plus size={16} aria-hidden="true" />
                Log session
              </Link>
            </div>
            <p className="max-w-[280px] text-[11px] leading-snug text-ink-mute lg:text-right">
              Build an Overall Progress, Daily Session or Session Range PDF, send it to
              Telegram, or copy a ready-to-paste caption. Private notes and error flags stay
              hidden by default.
            </p>
          </div>
        </div>

        {lastLessonTopic ? (
          <p className="relative mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl border border-line bg-input px-4 py-2.5 text-[12.5px] text-ink-soft">
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-mute">
              Last taught
            </span>
            {lastLessonTopic}
          </p>
        ) : null}

        {student.notes ? (
          <p className="relative mt-4 max-w-3xl rounded-2xl border border-line bg-input px-4 py-3 text-[13px] leading-relaxed text-ink-soft">
            <span className="mr-1.5 font-medium text-ink">Teacher note:</span>
            {student.notes}
          </p>
        ) : null}
      </section>

      {/* Snapshot stats */}
      <section
        aria-label="Student snapshot"
        className="density-grid grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
      >
        <StatCard
          label="Overall readiness"
          value={
            overallBand ? (
              <span className={`band ${BAND_CLASS[overallBand.key]}`}>{overallBand.label}</span>
            ) : (
              '—'
            )
          }
          hint={overallBand ? 'Qualitative band across scored sessions' : 'No assessments yet'}
          icon={TrendingUp}
        />
        <StatCard
          label="Sessions logged"
          value={num(scored.length)}
          hint={
            scored.length > 0
              ? `${num(totalMinutes)} minutes of micro-assessment${
                  ownSessions.length > scored.length
                    ? ` · ${num(ownSessions.length - scored.length)} attendance-only`
                    : ''
                }`
              : ownSessions.length > 0
                ? `${num(ownSessions.length)} attendance record${ownSessions.length === 1 ? '' : 's'} only`
                : 'Nothing logged yet'
          }
          icon={ClipboardList}
        />
        <StatCard
          label="Latest check-in"
          value={
            latestBand ? (
              <span className={`band ${BAND_CLASS[latestBand.key]}`}>{latestBand.label}</span>
            ) : (
              '—'
            )
          }
          hint={
            latest
              ? `${formatRelativeDate(latest.date)} · ${skillsForSession(latest).join(' + ')}`
              : 'Awaiting first session'
          }
          icon={Sparkles}
        />
        <StatCard
          label="Strongest skill"
          value={<span className="text-[24px] sm:text-[27px]">{strongest ? strongest.skill : '—'}</span>}
          hint={
            strongest
              ? `${getScoreBand(strongest.average).label} · ${num(strongest.count)} check-in${strongest.count === 1 ? '' : 's'}`
              : 'Log a few skills to compare'
          }
          icon={Award}
        />
      </section>

      {/* Attendance & next lesson */}
      <section className="density-grid grid gap-4 md:grid-cols-2">
        <div className="glass card-pad flex h-full flex-col rounded-[28px]">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="eyebrow">Attendance</p>
              <h2 className="section-heading mt-1 font-display text-[20px] font-semibold leading-tight text-ink">
                Present, late &amp; absences
              </h2>
            </div>
            <span className="text-xs text-ink-mute">
              {num(attendance.total)} entr{attendance.total === 1 ? 'y' : 'ies'}
            </span>
          </div>

          <AttendanceSummaryChips summary={attendance} className="mt-3.5" />

          {recentAttendance.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-dashed border-line px-4 py-5 text-center text-[12.5px] leading-relaxed text-ink-mute">
              Attendance appears here once sessions or class registers are logged.
            </p>
          ) : (
            <ul className="mt-4 space-y-1.5">
              {recentAttendance.map((session) => (
                <li
                  key={session.id}
                  className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 rounded-xl border border-line bg-input px-3 py-2 text-[12px]"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <AttendancePill status={session.attendance ?? 'present'} />
                    <span className="text-ink-mute tabular-nums">
                      {formatShortDate(session.date)}
                    </span>
                    <span className="truncate text-ink-soft">
                      {session.lessonTopic || session.task || 'Session'}
                    </span>
                  </span>
                  <span className="text-[11px] text-ink-mute">
                    {isAttendanceOnly(session)
                      ? 'Attendance only'
                      : getScoreBand(sessionOverallPercentage(session)).label}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <p className="mt-auto pt-4 text-[11px] leading-relaxed text-ink-mute">
            Attendance rate counts present and late entries. Excused and absent entries never
            affect readiness trends.
          </p>
        </div>

        <div className="glass card-pad flex h-full flex-col rounded-[28px]">
          <div>
            <p className="eyebrow">Focus</p>
            <h2 className="section-heading mt-1 font-display text-[20px] font-semibold leading-tight text-ink">
              Lesson &amp; focus
            </h2>
          </div>

          <div className="mt-3.5 rounded-2xl border border-line bg-input p-4">
            <p className="detail-label">Last taught topic</p>
            {lastLessonTopic ? (
              <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">{lastLessonTopic}</p>
            ) : (
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-mute">
                No lesson topic recorded yet.
              </p>
            )}
          </div>

          {strongest && focus ? (
            <p className="mt-auto border-t border-line pt-3.5 text-[12px] leading-relaxed text-ink-soft">
              Strongest:{' '}
              <span className="font-medium text-ink">
                {strongest.skill} · {getScoreBand(strongest.average).label}
              </span>
              {focus.skill !== strongest.skill ? (
                <>
                  {' '}
                  · Focus next:{' '}
                  <span className="font-medium text-ink">
                    {focus.skill} · {getScoreBand(focus.average).label}
                  </span>
                </>
              ) : null}
            </p>
          ) : (
            <p className="mt-auto border-t border-line pt-3.5 text-[12px] leading-relaxed text-ink-mute">
              Score a few sub-skills to see strongest and focus skills.
            </p>
          )}
        </div>
      </section>

      {/* Homework & exams */}
      <section
        aria-label="Homework and exams"
        className="density-grid grid gap-4 xl:grid-cols-2"
      >
        <HomeworkTracker
          records={student.homework}
          onSave={(next) => updateStudent(student.id, { homework: next })}
        />
        <ExamTracker
          exams={student.exams}
          targetLevel={student.targetLevel}
          onSave={(next) => updateStudent(student.id, { exams: next })}
          cadence={examCadence ?? undefined}
          onResetMilestone={() =>
            updateStudent(student.id, { examMilestoneResetDate: todayIso })
          }
        />
      </section>

      {/* Vocabulary bank for this learner */}
      <section aria-label="Student vocabulary bank">
        <div className="glass card-pad flex h-full flex-col rounded-[28px]">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="eyebrow">{FEATURE_COPY.en.vocabulary.title}</p>
              <h2 className="section-heading mt-1 font-display text-[20px] font-semibold leading-tight text-ink">
                Words taught to {firstName}
              </h2>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-ink-mute">
                {FEATURE_COPY.en.vocabulary.subtitle}
              </p>
            </div>
            <span className="chip px-2 py-0.5 text-[10.5px] tabular-nums">
              {num(studentVocabulary.length)}
            </span>
          </div>

          {vocabNotice ? (
            <p
              role="status"
              className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-full bg-sage-soft px-2.5 py-1 text-[11px] font-medium text-sage-strong"
            >
              <Check size={11} aria-hidden="true" />
              {vocabNotice}
            </p>
          ) : null}
          {vocabError ? (
            <p role="alert" className="mt-2 text-[12px] text-danger">
              {vocabError}
            </p>
          ) : null}

          {studentVocabulary.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-dashed border-line bg-input px-4 py-6 text-center text-[12.5px] text-ink-mute">
              No vocabulary recorded for {firstName} yet. Add words while logging a session,
              or attach an existing word from the combined bank.
            </p>
          ) : (
            <ul className="mt-3.5 grid gap-2.5 md:grid-cols-2 xl:grid-cols-3">
              {studentVocabulary.map((entry) => (
                <li
                  key={entry.id}
                  className="rounded-2xl border border-line bg-input px-3.5 py-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold leading-snug text-ink">
                        <span
                          className={
                            hasMyanmarScript(entry.term) ? 'font-myanmar my-safe' : undefined
                          }
                        >
                          {entry.term}
                        </span>
                      </p>
                      {entry.meaning ? (
                        <p className="mt-0.5 text-[12px] leading-relaxed text-ink-soft">
                          <span
                            className={
                              hasMyanmarScript(entry.meaning)
                                ? 'font-myanmar my-safe'
                                : undefined
                            }
                          >
                            {entry.meaning}
                          </span>
                        </p>
                      ) : null}
                      {entry.example ? (
                        <p className="mt-1 text-[11.5px] italic leading-relaxed text-ink-mute">
                          {entry.example}
                        </p>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDetachVocabulary(entry.id)}
                      disabled={vocabBusyId === entry.id}
                      className="shrink-0 rounded-full border border-line bg-glass px-2 py-1 text-[10.5px] font-medium text-ink-mute transition-colors hover:border-danger/50 hover:text-danger disabled:opacity-50"
                    >
                      {FEATURE_COPY.en.vocabulary.detachStudent}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {attachableVocabulary.length > 0 ? (
            <label className="mt-3.5 flex flex-col gap-1 text-[11.5px] font-medium text-ink-soft sm:flex-row sm:items-center sm:gap-2.5">
              <span className="shrink-0">{FEATURE_COPY.en.vocabulary.attachToStudent}</span>
              <select
                value=""
                disabled={vocabBusyId !== null}
                onChange={(event) => void handleAttachVocabulary(event.target.value)}
                className="field max-w-md py-1.5 text-[12px]"
              >
                <option value="">{FEATURE_COPY.en.vocabulary.attachToStudent}</option>
                {attachableVocabulary.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.term}
                    {entry.meaning ? ` — ${entry.meaning}` : ''}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
      </section>

      {/* Overall trend */}
      <section aria-label="Progress charts">
        <div className="glass card-pad flex h-full flex-col rounded-[28px]">
          <div>
            <p className="eyebrow">Readiness trend</p>
            <h2 className="section-heading mt-1 font-display text-[20px] font-semibold leading-tight text-ink">
              Progress over time
            </h2>
            <p className="mt-1 text-xs text-ink-mute">
              {effectiveTrendFilter === 'All'
                ? 'Overall readiness across every scored micro-assessment, oldest to newest.'
                : `${effectiveTrendFilter} readiness in sessions that assessed it.`}
            </p>
          </div>

          {availableSkills.length > 0 ? (
            <SegmentedControl<TrendFilter>
              label="Filter trend by skill"
              className="mt-3.5 w-fit max-w-full"
              value={effectiveTrendFilter}
              onChange={setTrendFilter}
              options={(['All', ...availableSkills] as TrendFilter[]).map((option) => ({
                id: option,
                label: (
                  <>
                    {option !== 'All' ? <SkillIcon skill={option} size={12} /> : null}
                    {option === 'All' ? 'All skills' : option}
                  </>
                ),
              }))}
            />
          ) : null}

          {trendData.length === 0 ? (
            <div className="flex flex-1 items-center justify-center py-16 text-center text-[13px] text-ink-mute">
              No scored sessions yet — the trend will appear here after the first check-in.
            </div>
          ) : (
            <div className="mt-4 h-[260px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 10, right: 8, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id={trendGradientId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={palette.secondary} stopOpacity={0.28} />
                      <stop offset="100%" stopColor={palette.secondary} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 6"
                    stroke={palette.grid}
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: palette.axis, fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    dy={8}
                    minTickGap={18}
                  />
                  <Tooltip
                    content={<TrendTooltip />}
                    cursor={{ stroke: palette.axis, strokeDasharray: '4 4', strokeOpacity: 0.7 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="score"
                    name="Readiness"
                    stroke={palette.sage}
                    strokeWidth={2.25}
                    fill={`url(#${trendGradientId})`}
                    dot={{ r: 3.5, fill: palette.dotFill, stroke: palette.sage, strokeWidth: 2 }}
                    activeDot={{ r: 5.5, fill: palette.sage, stroke: palette.tooltipBg, strokeWidth: 2 }}
                    isAnimationActive={motionEnabled}
                    animationDuration={motionEnabled ? 220 : 0}
                    animationEasing="ease-out"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* Per-skill graphical skill maps */}
      <section aria-label="Skill maps">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="eyebrow">Skill maps</p>
            <h2 className="section-heading mt-1 font-display text-[20px] font-semibold leading-tight text-ink">
              Tracked skills first
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-ink-mute">
              Only assessed / tracked skills are shown by default, with a first-vs-latest delta for
              each one. Unassessed skills stay hidden until you choose{' '}
              <span className="font-medium text-ink-soft">Show all skills</span>.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {rankedSkills.length === 0 ? (
              <span className="unassessed-label">Awaiting first assessment</span>
            ) : null}
            {untrackedSkillCount > 0 || showAllSkills ? (
              <button
                type="button"
                onClick={() => setShowAllSkills((value) => !value)}
                aria-pressed={showAllSkills}
                className="btn btn-soft px-3 py-1.5 text-[12px]"
              >
                {showAllSkills
                  ? `Show tracked only (${num(assessedSkills.length)})`
                  : `Show all skills (${num(skillStats.length)})`}
              </button>
            ) : null}
          </div>
        </div>

        {assessedSkills.length > 0 ? (
          <div
            className="mb-4 flex flex-wrap gap-1.5"
            aria-label="Tracked skill first-to-latest delta"
          >
            {assessedSkills.map((stat) => {
              const delta = trackedDeltas[stat.skill]
              return (
                <span
                  key={stat.skill}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-input px-2.5 py-1 text-[11px]"
                  data-skill={stat.skill}
                >
                  <SkillIcon skill={stat.skill} size={11} />
                  <span className="font-medium text-ink">{stat.skill}</span>
                  {delta ? (
                    <>
                      <span className="text-ink-mute tabular-nums">
                        {getScoreBand(delta.first).label}
                      </span>
                      <ArrowRight size={10} className="text-ink-mute" aria-hidden="true" />
                      <span className="font-semibold text-ink">
                        {getScoreBand(delta.latest).label}
                      </span>
                      <span
                        className={classNames(
                          'inline-flex items-center gap-0.5 font-medium tabular-nums',
                          delta.delta > 0
                            ? 'text-sage-strong'
                            : delta.delta < 0
                              ? 'text-danger'
                              : 'text-ink-mute',
                        )}
                        title={`Tracked delta ${delta.delta > 0 ? '+' : ''}${num(delta.delta)} across ${num(delta.count)} check-in${delta.count === 1 ? '' : 's'}`}
                      >
                        {delta.delta > 0 ? (
                          <ArrowUpRight size={10} aria-hidden="true" />
                        ) : delta.delta < 0 ? (
                          <ArrowDownRight size={10} aria-hidden="true" />
                        ) : (
                          <Minus size={10} aria-hidden="true" />
                        )}
                        {delta.delta > 0 ? '+' : ''}
                        {num(delta.delta)}
                      </span>
                    </>
                  ) : (
                    <span className="font-semibold text-ink">
                      {getScoreBand(stat.average).label}
                    </span>
                  )}
                </span>
              )
            })}
          </div>
        ) : null}

        {visibleSkillStats.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-input px-4 py-8 text-center">
            <p className="text-[13px] font-medium text-ink-soft">
              No tracked skills yet
            </p>
            <p className="mt-1 max-w-xs text-[12px] leading-relaxed text-ink-mute">
              Score a few sub-skills in a session and only those assessed skills will appear here —
              unassessed skills never clutter the default view.
            </p>
            {skillStats.length > 0 ? (
              <button
                type="button"
                onClick={() => setShowAllSkills(true)}
                className="btn btn-soft mt-3 px-3 py-1.5 text-[12px]"
              >
                Show all skills ({num(skillStats.length)})
              </button>
            ) : null}
          </div>
        ) : (
          <motion.div
            layout={motionEnabled}
            transition={{ duration: motionEnabled ? 0.2 : 0, ease: 'easeOut' }}
            className="density-grid grid gap-4 md:grid-cols-2 xl:grid-cols-3"
          >
            <AnimatePresence initial={false}>
              {visibleSkillStats.map((item) => (
                <motion.div
                  key={item.skill}
                  layout={motionEnabled}
                  initial={motionEnabled ? { opacity: 0, y: 6 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  exit={motionEnabled ? { opacity: 0, scale: 0.98 } : { opacity: 0 }}
                  transition={{ duration: motionEnabled ? 0.2 : 0, ease: 'easeOut' }}
                >
                  <SkillMapCard skill={item.skill} sessions={ownSessions} stat={item} />
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </section>

      {/* History */}
      <section aria-label="Session history">
        <div className="glass card-pad flex h-full flex-col rounded-[28px]">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="eyebrow">History</p>
              <h2 className="section-heading mt-1 font-display text-[20px] font-semibold leading-tight text-ink">
                Session log
              </h2>
            </div>
            <span className="text-xs text-ink-mute">
              {num(filteredSessions.length)} of {num(ownSessions.length)} entr
              {ownSessions.length === 1 ? 'y' : 'ies'}
              {activeHistoryTag ? ` · ${activeHistoryTag.label}` : ''}
            </span>
          </div>

          {ownSessions.length > 0 ? (
            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-ink-mute">
                School tag
              </span>
              <SourceFilterPills
                value={activeHistorySource}
                options={historySources}
                counts={historySourceCounts}
                onChange={setHistorySource}
                label="Filter session history by school tag"
              />
            </div>
          ) : null}

          {ownSessions.length === 0 ? (
            <div className="mt-5 flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-line px-5 py-10 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-sage-soft text-sage-strong">
                <NotebookPen size={18} aria-hidden="true" />
              </span>
              <p className="mt-3 font-display text-[19px] font-medium text-ink">No sessions yet</p>
              <p className="mt-1 max-w-xs text-[13px] leading-relaxed text-ink-soft">
                Log {firstName}&apos;s first micro-assessment to start the progress timeline.
              </p>
              <Link to={`/log?student=${student.id}`} className="btn btn-primary mt-4">
                <Plus size={15} aria-hidden="true" />
                Log first session
              </Link>
            </div>
          ) : filteredSessions.length === 0 ? (
            <div className="mt-5 flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-line px-5 py-9 text-center">
              <p className="font-display text-[18px] font-medium text-ink">
                No sessions from {activeHistoryTag?.label ?? activeHistorySource}
              </p>
              <p className="mt-1 max-w-xs text-[13px] leading-relaxed text-ink-soft">
                {firstName} has no logged sessions with this school tag yet. Clear the filter to
                see every entry.
              </p>
              <button
                type="button"
                onClick={() => setHistorySource('All')}
                className="btn btn-soft mt-4"
              >
                Show all sessions
              </button>
            </div>
          ) : (
            <>
              <ul className="mt-4 space-y-2.5">
                {visibleSessions.map((session) => (
                  <SessionHistoryRow key={session.id} session={session} />
                ))}
              </ul>
              {filteredSessions.length > 6 ? (
                <button
                  type="button"
                  onClick={() =>
                    setVisibleCount((count) =>
                      count >= filteredSessions.length ? 6 : filteredSessions.length,
                    )
                  }
                  className="btn btn-ghost mt-3 self-center text-[12.5px]"
                >
                  {visibleCount >= filteredSessions.length
                    ? 'Show fewer sessions'
                    : `Show all ${num(filteredSessions.length)} entries`}
                </button>
              ) : null}
            </>
          )}

          <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-line pt-3.5 text-[11.5px] text-ink-mute">
            <span>Tap any session to see sub-skill lights, flagged errors and next class cue.</span>
            {clockCounts.total > 0 ? (
              <span className="inline-flex items-center gap-1.5">
                · All time:
                <TrafficLightCounts counts={clockCounts} showLabels />
              </span>
            ) : null}
          </p>
        </div>
      </section>

      {/* Report card modal: Overall Progress + Daily Session, preview & PNG / Telegram actions */}
      <AnimatePresence>
        {exportOpen ? (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
            initial={motionEnabled ? { opacity: 0 } : false}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: motionEnabled ? 0.18 : 0, ease: 'easeOut' }}
          >
            <button
              type="button"
              aria-label="Close report card preview"
              onClick={closeExportModal}
              className="absolute inset-0 cursor-default bg-[var(--overlay)]"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="export-card-heading"
              initial={motionEnabled ? { opacity: 0, y: 10, scale: 0.99 } : false}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={motionEnabled ? { opacity: 0, y: 8, scale: 0.99 } : { opacity: 0 }}
              transition={{ duration: motionEnabled ? 0.2 : 0, ease: 'easeOut' }}
              className="glass-strong relative z-10 flex max-h-[94vh] w-full max-w-[900px] flex-col overflow-hidden rounded-[28px]"
            >
            <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
              <div className="min-w-0">
                <p className="eyebrow">Reports &amp; Telegram</p>
                <h2
                  id="export-card-heading"
                  className="mt-0.5 font-display text-[20px] font-semibold leading-tight text-ink"
                >
                  Report card preview
                </h2>
                <p className="mt-1 max-w-xl text-[12px] leading-snug text-ink-mute">
                  Overall Progress, Daily Session or a Session Range PDF. Only assessed skills
                  appear. Private notes and error flags stay hidden unless you turn them on in
                  Options.
                </p>
              </div>
              <button
                type="button"
                onClick={closeExportModal}
                disabled={exportBusy}
                aria-label="Close report card preview"
                className="btn btn-ghost h-8 w-8 shrink-0 rounded-full px-0 py-0"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-auto bg-[var(--canvas)]/55 px-3 py-4 sm:px-6">
              <div className="mx-auto flex w-full max-w-[760px] flex-col gap-2.5 pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <SegmentedControl<ExportMode>
                    layoutId="student-export-mode"
                    label="Report card type"
                    className="w-auto"
                    value={exportMode}
                    onChange={(mode) => {
                      setExportMode(mode)
                      setShareNote(null)
                      setExportError(null)
                      setRecapCopied(false)
                      setImageCopied(false)
                      if (mode === 'daily' && !selectedSessionId && ownSessions[0]) {
                        setSelectedSessionId(ownSessions[0].id)
                      }
                      if (mode === 'range') {
                        if (!rangeFromId && chronologicalSessions[0]) {
                          setRangeFromId(chronologicalSessions[0].id)
                        }
                        if (!rangeToId && chronologicalSessions.length > 0) {
                          setRangeToId(
                            chronologicalSessions[chronologicalSessions.length - 1].id,
                          )
                        }
                      }
                    }}
                    options={[
                      {
                        id: 'overall',
                        label: 'Overall progress',
                        className: 'px-3 py-1.5 text-[12px]',
                      },
                      {
                        id: 'daily',
                        label: 'Daily session',
                        disabled: ownSessions.length === 0,
                        title:
                          ownSessions.length === 0
                            ? 'Log a session to build a daily report'
                            : undefined,
                        className: 'px-3 py-1.5 text-[12px]',
                      },
                      {
                        id: 'range',
                        label: 'Session range',
                        disabled: ownSessions.length === 0,
                        title:
                          ownSessions.length === 0
                            ? 'Log sessions to build a range report'
                            : undefined,
                        className: 'px-3 py-1.5 text-[12px]',
                      },
                    ]}
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-medium text-ink-mute">Language</span>
                    <SegmentedControl<ShareLang>
                      layoutId="student-export-lang"
                      label="Report language"
                      className="w-auto"
                      value={shareLang}
                      onChange={(lang) => {
                        setShareLang(lang)
                        setShareNote(null)
                        setExportError(null)
                        setRecapCopied(false)
                        setImageCopied(false)
                      }}
                      options={(['en', 'my'] as ShareLang[]).map((lang) => ({
                        id: lang,
                        label: SHARE_LANG_LABELS[lang],
                        className: classNames(
                          'px-3 py-1.5 text-[12px]',
                          lang === 'my' && 'font-myanmar my-safe',
                        ),
                      }))}
                    />
                    <button
                      type="button"
                      onClick={() => setExportOptionsOpen((value) => !value)}
                      aria-expanded={exportOptionsOpen}
                      className="btn btn-soft px-2.5 py-1.5 text-[12px]"
                    >
                      <SlidersHorizontal size={13} aria-hidden="true" />
                      Options
                    </button>
                  </div>
                </div>

                <AnimatePresence initial={false}>
                  {exportOptionsOpen ? (
                    <motion.div
                      initial={motionEnabled ? { opacity: 0, height: 0 } : false}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={motionEnabled ? { opacity: 0, height: 0 } : { opacity: 0 }}
                      transition={{ duration: motionEnabled ? 0.2 : 0, ease: 'easeOut' }}
                      className="overflow-hidden"
                    >
                      <div className="grid gap-2 rounded-2xl border border-line bg-input p-3 sm:grid-cols-2">
                        <div className="flex items-center justify-between gap-3 sm:col-span-2">
                          <span className="text-[12px] text-ink-soft">PNG export size</span>
                          <SegmentedControl<'1' | '2'>
                            layoutId="student-export-scale"
                            label="PNG export scale"
                            className="w-auto"
                            value={exportScale === 2 ? '2' : '1'}
                            onChange={(next) => {
                              setExportScale(next === '2' ? 2 : 1)
                              setShareNote(null)
                              setExportError(null)
                            }}
                            options={[
                              {
                                id: '1',
                                label: '1×',
                                title: 'Smaller 1× PNG — faster to share',
                                className: 'px-2.5 py-1.5 text-[12px] tabular-nums',
                              },
                              {
                                id: '2',
                                label: '2×',
                                title: 'Sharper 2× PNG — best for Telegram & printing',
                                className: 'px-2.5 py-1.5 text-[12px] tabular-nums',
                              },
                            ]}
                          />
                        </div>
                        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-line bg-glass-strong px-3 py-2">
                          <span className="text-[12px] leading-snug text-ink-soft">
                            Include private teacher notes
                            {!historyNotesAvailable ? ' (none saved)' : ''}
                          </span>
                          <input
                            type="checkbox"
                            checked={includeNotes}
                            disabled={!historyNotesAvailable}
                            onChange={(event) => {
                              setIncludeNotes(event.target.checked)
                              setShareNote(null)
                            }}
                            className="h-4 w-4 shrink-0 accent-[var(--sage-strong)] disabled:opacity-40"
                          />
                        </label>
                        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-line bg-glass-strong px-3 py-2">
                          <span className="text-[12px] leading-snug text-ink-soft">
                            Include internal error flags ({num(activeFlagList.length)} flagged)
                          </span>
                          <input
                            type="checkbox"
                            checked={includeFlags}
                            onChange={(event) => {
                              setIncludeFlags(event.target.checked)
                              setShareNote(null)
                            }}
                            className="h-4 w-4 shrink-0 accent-[var(--sage-strong)]"
                          />
                        </label>
                        {exportMode === 'overall' ? (
                          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-line bg-glass-strong px-3 py-2 sm:col-span-2">
                            <span className="text-[12px] leading-snug text-ink-soft">
                              Include recent homework status &amp; feedback (
                              {num(reportHomeworkItems.length)} tracked)
                            </span>
                            <input
                              type="checkbox"
                              checked={includeHomework}
                              onChange={(event) => {
                                setIncludeHomework(event.target.checked)
                                setShareNote(null)
                              }}
                              className="h-4 w-4 shrink-0 accent-[var(--sage-strong)]"
                            />
                          </label>
                        ) : null}
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>

                {exportMode === 'daily' ? (
                  <label className="flex flex-col gap-1 text-[11.5px] font-medium text-ink-soft sm:flex-row sm:items-center sm:gap-2.5">
                    <span className="shrink-0">Session to report</span>
                    <select
                      value={dailySession?.id ?? ''}
                      onChange={(event) => {
                        setSelectedSessionId(event.target.value)
                        setShareNote(null)
                        setExportError(null)
                        setRecapCopied(false)
                      }}
                      className="field flex-1 py-2 text-[12.5px]"
                      disabled={ownSessions.length === 0}
                    >
                      {ownSessions.length === 0 ? (
                        <option value="">No sessions logged yet</option>
                      ) : null}
                      {ownSessions.slice(0, 40).map((session) => (
                        <option key={session.id} value={session.id}>
                          {formatDate(session.date)} ·{' '}
                          {session.lessonTopic || session.task || 'Session'}
                          {session.attendance ? ` · ${reportCopy.attendanceStatus[sessionAttendance(session)]}` : ''}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}

                {exportMode === 'range' ? (
                  chronologicalSessions.length === 0 ? (
                    <p className="rounded-2xl border border-dashed border-line bg-input px-3.5 py-3 text-[12px] leading-relaxed text-ink-mute">
                      {reportCopy.range.empty}
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const startIdx = Math.max(0, chronologicalSessions.length - 8)
                            setRangeFromId(chronologicalSessions[startIdx]?.id ?? '')
                            setRangeToId(chronologicalSessions[chronologicalSessions.length - 1]?.id ?? '')
                            setShareNote(null)
                            setExportError(null)
                            setRecapCopied(false)
                          }}
                          className="rounded-full border border-line bg-input px-3 py-1 text-[11.5px] font-medium text-ink-soft transition-colors hover:border-line-strong hover:text-ink"
                        >
                          Last 8 sessions
                        </button>
                      </div>
                      <div className="grid gap-2.5 sm:grid-cols-2">
                      <label className="flex flex-col gap-1 text-[11.5px] font-medium text-ink-soft">
                        <span>{reportCopy.range.fromLabel}</span>
                        <select
                          value={rangeBounds.fromId}
                          onChange={(event) => {
                            setRangeFromId(event.target.value)
                            setShareNote(null)
                            setExportError(null)
                            setRecapCopied(false)
                          }}
                          className="field py-2 text-[12.5px]"
                        >
                          {chronologicalSessions.map((session) => (
                            <option key={session.id} value={session.id}>
                              {formatDate(session.date)} ·{' '}
                              {session.lessonTopic || session.task || 'Session'}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="flex flex-col gap-1 text-[11.5px] font-medium text-ink-soft">
                        <span>{reportCopy.range.toLabel}</span>
                        <select
                          value={rangeBounds.toId}
                          onChange={(event) => {
                            setRangeToId(event.target.value)
                            setShareNote(null)
                            setExportError(null)
                            setRecapCopied(false)
                          }}
                          className="field py-2 text-[12.5px]"
                        >
                          {chronologicalSessions.map((session) => (
                            <option key={session.id} value={session.id}>
                              {formatDate(session.date)} ·{' '}
                              {session.lessonTopic || session.task || 'Session'}
                            </option>
                          ))}
                        </select>
                      </label>
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-ink-mute sm:col-span-2">
                        <span>{reportCopy.range.autoOrder}</span>
                        {rangeDateLabel ? (
                          <span className="font-medium text-ink-soft">
                            {reportCopy.range.dateRangeNote(
                              formatDate(rangeSessions[0].date),
                              formatDate(rangeSessions[rangeSessions.length - 1].date),
                            )}{' '}
                            · {reportCopy.range.sessionsInRange}: {num(rangeSessions.length)}
                          </span>
                        ) : null}
                      </p>
                    </div>
                    </div>
                  )
                ) : null}

              </div>

              <div className="overflow-x-auto pb-2">
                <motion.div
                  key={`${exportMode}-${shareLang}`}
                  initial={motionEnabled ? { opacity: 0 } : false}
                  animate={{ opacity: 1 }}
                  transition={{ duration: motionEnabled ? 0.18 : 0, ease: 'easeOut' }}
                >
                {exportMode === 'overall' ? (
                  <ReportCard
                    key="overall"
                    ref={shareCardRef}
                    variant="overall"
                    student={student}
                    groupName={school?.name}
                    tag={resolveSchoolTag(studentSource, schoolTags)}
                    lang={shareLang}
                    teacherName={teacherName}
                    fontFamily={shareFontStack}
                    includeNotes={includeNotes && Boolean(student.notes)}
                    includeFlags={includeFlags}
                    updatedLabel={latest ? formatDate(latest.date) : formatDate(student.joinedAt)}
                    sessionsCount={scored.length}
                    attendanceRate={attendance.rate}
                    assessedSkills={assessedSkills.map((stat) => ({
                      skill: stat.skill,
                      average: Math.round(stat.average),
                    }))}
                    strongest={
                      strongest
                        ? { skill: strongest.skill, average: Math.round(strongest.average) }
                        : null
                    }
                    trend={recentTrend}
                    strengths={topGreenWinDisplays}
                    target={reportTarget}
                    includeHomework={includeHomework}
                    homeworkItems={reportHomeworkItems}
                    notes={student.notes}
                    flaggedErrors={overallFlaggedErrors}
                    selectedSubskills={overallSelectedSubskills}
                    flaggedDiagnosticIds={overallFlaggedDiagnostics}
                    customDiagnostics={customDiagnostics}
                  />
                ) : exportMode === 'daily' ? (
                  <ReportCard
                    key="daily"
                    ref={shareCardRef}
                    variant="daily"
                    student={student}
                    groupName={school?.name}
                    tag={resolveSchoolTag(studentSource, schoolTags)}
                    lang={shareLang}
                    teacherName={teacherName}
                    fontFamily={shareFontStack}
                    includeNotes={includeNotes && Boolean(dailySession?.notes ?? student.notes)}
                    includeFlags={includeFlags}
                    dateLabel={
                      dailySession
                        ? formatDate(dailySession.date)
                        : formatDate(todayInputValue())
                    }
                    durationMin={dailySession?.durationMin ?? 0}
                    lessonTopic={dailyTopic}
                    attendance={dailyAttendance}
                    assessedSkills={dailyAssessedSkills}
                    wins={dailyWins}
                    homework={dailyHomework || undefined}
                    homeworkItems={reportHomeworkItems.slice(0, 2)}
                    nextClassCue={dailyNextCue ?? undefined}
                    notes={dailySession?.notes ?? student.notes}
                    flaggedErrors={dailySession?.flaggedErrors ?? []}
                    selectedSubskills={dailySelectedSubskills}
                    flaggedDiagnosticIds={dailySession?.flaggedDiagnosticIds ?? []}
                    customDiagnostics={customDiagnostics}
                  />
                ) : (
                  <ReportCard
                    key="range"
                    ref={shareCardRef}
                    variant="range"
                    student={student}
                    groupName={school?.name}
                    tag={resolveSchoolTag(studentSource, schoolTags)}
                    lang={shareLang}
                    teacherName={teacherName}
                    fontFamily={shareFontStack}
                    includeNotes={includeNotes && Boolean(rangeNotes)}
                    includeFlags={includeFlags}
                    dateLabel={rangeDateLabel || formatDate(todayInputValue())}
                    sessionsCount={rangeSessions.length}
                    totalMinutes={rangeTotalMinutes}
                    attendanceRate={rangeAttendance.rate}
                    assessedSkills={rangeAssessedSkills.map((stat) => ({
                      skill: stat.skill,
                      average: Math.round(stat.average),
                    }))}
                    strongest={
                      rangeStrongest
                        ? {
                            skill: rangeStrongest.skill,
                            average: Math.round(rangeStrongest.average),
                          }
                        : null
                    }
                    trend={rangeTrend}
                    strengths={rangeWins}
                    target={rangeTarget}
                    sessions={rangeSessions.map((session) => ({
                      id: session.id,
                      dateLabel: formatDate(session.date),
                      topic:
                        session.lessonTopic ||
                        session.task ||
                        session.topicBlocks
                          ?.map((block) => block.title || block.focus)
                          .filter(Boolean)
                          .join(' · ') ||
                        '',
                      durationMin: session.durationMin,
                      attendance: sessionAttendance(session),
                      isExam: session.isExam,
                      examTitle: session.examTitle,
                    }))}
                    vocabulary={rangeVocabulary}
                    homeworkNotes={rangeHomeworkNotes}
                    notes={rangeNotes}
                    flaggedErrors={rangeFlaggedErrors}
                    selectedSubskills={rangeSelectedSubskills}
                    flaggedDiagnosticIds={rangeFlaggedDiagnostics}
                    customDiagnostics={customDiagnostics}
                  />
                )}
                </motion.div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-line px-5 py-4 sm:px-6">
              <div className="min-w-0 flex-1 basis-full text-[11.5px] leading-snug sm:basis-auto">
                {exportError ? (
                  <p role="alert" className="text-danger">
                    {exportError}
                  </p>
                ) : shareNote ? (
                  <p role="status" className="text-ink-soft">
                    {shareNote}
                  </p>
                ) : (
                  <p className="text-ink-mute">
                    Prepared by {teacherName || 'Sayar Peter'} · renders at 760px as a crisp{' '}
                    {exportScale}× PNG with a ready-to-paste Telegram caption.
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyRecap()}
                  title={reportCaption}
                  className="btn btn-soft px-3.5 py-2 text-[12.5px]"
                >
                  {recapCopied ? (
                    <Check size={14} aria-hidden="true" />
                  ) : (
                    <Copy size={14} aria-hidden="true" />
                  )}
                  {recapCopied ? 'Caption copied' : 'Copy caption'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyImage()}
                  disabled={exportBusy}
                  title="Copy the rendered PNG to the clipboard"
                  className="btn btn-soft px-3.5 py-2 text-[12.5px]"
                >
                  {imageCopied ? (
                    <Check size={14} aria-hidden="true" />
                  ) : (
                    <Copy size={14} aria-hidden="true" />
                  )}
                  {imageCopied ? 'Image copied' : 'Copy image'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownloadPng()}
                  disabled={exportBusy}
                  className="btn btn-soft px-3.5 py-2 text-[12.5px]"
                >
                  {exportBusy ? (
                    <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Download size={14} aria-hidden="true" />
                  )}
                  {exportBusy ? 'Rendering…' : 'Download PNG'}
                </button>
                {exportMode === 'range' ? (
                  <button
                    type="button"
                    onClick={handleDownloadRangePdf}
                    disabled={exportBusy || rangePdfBusy || rangeSessions.length === 0}
                    className="btn btn-primary px-3.5 py-2 text-[12.5px]"
                  >
                    {rangePdfBusy ? (
                      <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Download size={14} aria-hidden="true" />
                    )}
                    {rangePdfBusy
                      ? reportCopy.range.exporting
                      : reportCopy.range.exportPdf}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => void handleSendTelegram()}
                  disabled={exportBusy}
                  className="btn btn-soft px-3.5 py-2 text-[12.5px]"
                >
                  {exportBusy ? (
                    <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Send size={14} aria-hidden="true" />
                  )}
                  Send to Telegram
                </button>
              </div>
            </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <StudentProfileEditDialog
        open={profileEditOpen}
        student={student}
        onClose={closeProfileEdit}
        onSaved={() => setBanner('updated')}
      />

      {/* Toast confirmation for 1-tap Telegram caption copy */}
      <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[60] flex justify-center px-4">
        <AnimatePresence>
          {recapCopied || imageCopied ? (
            <motion.div
              role="status"
              initial={motionEnabled ? { opacity: 0, y: 8 } : false}
              animate={{ opacity: 1, y: 0 }}
              exit={motionEnabled ? { opacity: 0, y: 8 } : { opacity: 0 }}
              transition={{ duration: motionEnabled ? 0.2 : 0, ease: 'easeOut' }}
              className="glass-strong flex items-center gap-2 rounded-full border-sage-strong/35 px-4 py-2.5 text-[12.5px] font-medium text-ink"
            >
              <CheckCircle2 size={15} className="text-sage-strong" aria-hidden="true" />
              {imageCopied && !recapCopied
                ? 'Report image copied — ready to paste in Telegram'
                : 'Caption copied — ready to paste in Telegram'}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </PageTransition>
  )
}
