import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { toPng } from 'html-to-image'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  Download,
  GraduationCap,
  LoaderCircle,
  NotebookPen,
  Plus,
  School as SchoolIcon,
  Send,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react'
import { getScoreBand } from '../data/cefr'
import { effectiveStudentSource } from '../data/sources'
import { countTrafficLights } from '../data/subskillChecklists'
import {
  buildTelegramRecap,
  greenWinChecks,
  greenWins,
  nextFocusFromChecks,
} from '../lib/cues'
import {
  SHARE_CARD_COPY,
  SHARE_LANG_LABELS,
  skillLabel,
  subskillLabel,
  type ShareLang,
} from '../lib/i18n'
import { usePreferences } from '../lib/preferences'
import {
  isAttendanceOnly,
  scoredSessions,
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
import { EmptyState } from '../components/EmptyState'
import { LevelBadge } from '../components/LevelBadge'
import { PageLoader } from '../components/PageLoader'
import { PageTransition } from '../components/PageTransition'
import { SessionHistoryRow } from '../components/SessionHistoryRow'
import { SkillIcon } from '../components/SkillIcon'
import { SkillMapCard } from '../components/SkillMapCard'
import { SkillPill } from '../components/SkillPill'
import { SourceBadge } from '../components/SourceBadge'
import { SourceFilterPills } from '../components/SourceFilterPills'
import { StatCard } from '../components/StatCard'
import { TrafficLightCounts } from '../components/TrafficLight'

type TrendFilter = 'All' | Skill
type BannerKind = 'logged' | 'created'

const SHARE_SKILL_COLORS: Record<Skill, string> = {
  Speaking: '#b4604e',
  Grammar: '#5d6db8',
  Vocabulary: '#b07f35',
  Reading: '#5e8c64',
  Listening: '#46828f',
  Writing: '#8e5e9b',
}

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
    <div className="glass-strong rounded-2xl px-3.5 py-2.5 text-xs shadow-matte">
      <p className="font-semibold text-ink">
        {point.score}% <span className="font-normal text-ink-mute">· {point.label}</span>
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
  const { students, schools, sessions, status } = useData()
  const { palette, theme } = useTheme()
  const { chime, myanmarFont } = usePreferences()
  const shareCardRef = useRef<HTMLDivElement>(null)

  const [banner, setBanner] = useState<BannerKind | null>(null)
  const [trendFilter, setTrendFilter] = useState<TrendFilter>('All')
  const [historySource, setHistorySource] = useState<'All' | ClassSource>('All')
  const [visibleCount, setVisibleCount] = useState(6)
  const [exportOpen, setExportOpen] = useState(false)
  const [exportBusy, setExportBusy] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)
  const [includeNotes, setIncludeNotes] = useState(false)
  const [shareLang, setShareLang] = useState<ShareLang>('en')
  const [shareNote, setShareNote] = useState<string | null>(null)
  const [recapCopied, setRecapCopied] = useState(false)
  const recapTimer = useRef<number | null>(null)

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
    setExportError(null)
    setShareNote(null)
    setShareLang('en')
    setRecapCopied(false)
  }, [id])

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

  const plannedNextTopic = useMemo(() => {
    if (!student) return undefined
    if (student.nextLessonTopic) return student.nextLessonTopic
    return ownSessions.find((session) => session.nextLessonTopic)?.nextLessonTopic
  }, [student, ownSessions])

  const lastLessonTopic = useMemo(
    () => ownSessions.find((session) => session.lessonTopic)?.lessonTopic,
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
    if (plannedNextTopic) return plannedNextTopic
    const cueFocus = nextFocusFromChecks(latest?.subskillChecks ?? [])
    if (cueFocus) return cueFocus
    const weakest = [...rankedSkills].reverse()[0]
    return weakest ? `${weakest.skill} (${weakest.average}%)` : null
  }, [plannedNextTopic, latest, rankedSkills])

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
    if (plannedNextTopic) return plannedNextTopic
    const weakCheck = nextFocusFromChecks(latest?.subskillChecks ?? [])
    if (weakCheck) return subskillLabel(weakCheck, 'my')
    const weakest = [...rankedSkills].reverse()[0]
    return weakest ? `${skillLabel(weakest.skill, 'my')} (${weakest.average}%)` : null
  }, [shareLang, nextClassFocus, plannedNextTopic, latest, rankedSkills])

  // Clean 3-line Telegram recap: Topic, Wins, Next Focus.
  const telegramRecap = useMemo(() => {
    const latestWinsChecks = greenWinChecks(latest?.subskillChecks ?? [], shareLang, 3).map(
      (win) => win.display,
    )
    const englishTopic = latest?.lessonTopic || latest?.task || (latest ? 'Latest assessed session' : 'Getting started')
    const topic =
      shareLang === 'my'
        ? latest?.lessonTopic || latest?.task || undefined
        : englishTopic
    const wins = latestWinsChecks.length > 0 ? latestWinsChecks : topGreenWinDisplays
    const focusCheck = nextFocusFromChecks(latest?.subskillChecks ?? [])
    const nextFocus =
      shareLang === 'my'
        ? focusCheck
          ? subskillLabel(focusCheck, 'my')
          : (localisedNextFocus ?? undefined)
        : (focusCheck ?? nextClassFocus ?? undefined)
    return buildTelegramRecap({
      studentName: student?.name,
      topic,
      wins,
      nextFocus,
      lang: shareLang,
    })
  }, [latest, student?.name, shareLang, topGreenWinDisplays, localisedNextFocus, nextClassFocus])

  const shareCopy = SHARE_CARD_COPY[shareLang]
  const shareFontStack =
    shareLang === 'my' && myanmarFont
      ? `"${myanmarFont}", ${shareCopy.fontStack}`
      : shareCopy.fontStack

  const shareFileName = () => {
    const slug = (student?.name ?? '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
    return `sayarlog-${slug || 'student'}-${todayInputValue()}.png`
  }

  const renderShareCard = async (): Promise<string> => {
    const node = shareCardRef.current
    if (!node) throw new Error('The progress card is not ready yet.')
    return toPng(node, {
      cacheBust: true,
      pixelRatio: 2,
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
    setExportOpen(true)
  }

  const closeExportModal = () => {
    if (exportBusy) return
    setExportOpen(false)
    setExportError(null)
    setShareNote(null)
  }

  const handleDownloadPng = async () => {
    if (exportBusy || !student) return
    setExportBusy(true)
    setExportError(null)
    setShareNote(null)
    try {
      const dataUrl = await renderShareCard()
      downloadDataUrl(dataUrl, shareFileName())
      setShareNote('PNG downloaded — attach it to Telegram or share it anywhere.')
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
            title: `${student.name} — SayarLog progress`,
            text: telegramRecap,
          })
          setShareNote('Progress card shared via your device’s share sheet.')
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
      )}&text=${encodeURIComponent(telegramRecap)}`
      if (telegramTab) {
        try {
          telegramTab.opener = null
        } catch {
          /* ignore */
        }
        telegramTab.location.href = shareUrl
        setShareNote(
          'PNG downloaded. Attach it in Telegram — the 3-line recap caption is pre-filled for you.',
        )
      } else {
        const opened = window.open(shareUrl, '_blank', 'noopener,noreferrer')
        setShareNote(
          opened
            ? 'PNG downloaded. Attach it in Telegram — the 3-line recap caption is pre-filled for you.'
            : 'PNG downloaded. Pop-ups were blocked, so open Telegram yourself, attach the PNG and paste the recap.',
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
        await navigator.clipboard.writeText(telegramRecap)
      } else {
        const area = document.createElement('textarea')
        area.value = telegramRecap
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
      if (recapTimer.current) window.clearTimeout(recapTimer.current)
      recapTimer.current = window.setTimeout(() => setRecapCopied(false), 2400)
      chime('success')
    } catch (error) {
      console.error('SayarLog: could not copy the Telegram recap.', error)
      setExportError('Could not copy to the clipboard. Please try again.')
      chime('error')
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
            initial={{ opacity: 0, y: -8, height: 0 }}
            animate={{ opacity: 1, y: 0, height: 'auto' }}
            exit={{ opacity: 0, y: -8, height: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <div className="glass flex items-start gap-3 rounded-2xl border-sage-strong/40 px-4 py-3 text-[13px] text-ink-soft">
              <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-sage-strong" aria-hidden="true" />
              <p className="flex-1 leading-relaxed">
                {banner === 'logged'
                  ? `Session saved and added to ${firstName}'s log.`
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
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 h-60 w-60 rounded-full bg-sage-soft blur-2xl"
        />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start sm:gap-5">
            <Avatar name={student.name} size="xl" />
            <div className="min-w-0">
              <h1 className="font-display text-[clamp(1.8rem,3.6vw,2.4rem)] font-medium leading-[1.08] tracking-[-0.015em] text-ink">
                {student.name}
              </h1>
              {student.nameMy ? (
                <p lang="my" className="mt-1 font-myanmar text-[15px] leading-snug text-ink-soft">
                  {student.nameMy}
                </p>
              ) : null}

              <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                <SourceBadge source={studentSource} />
                <span className="chip">
                  <SchoolIcon size={12} aria-hidden="true" />
                  {school?.name ?? 'Unassigned school'}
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
                {student.subLevel ? (
                  <span className="chip normal-case tracking-normal">{student.subLevel}</span>
                ) : null}
                <ArrowRight size={14} className="text-ink-mute" aria-hidden="true" />
                <span>Target</span>
                <LevelBadge level={student.targetLevel} className="opacity-85" />
                <span className="ml-1 flex items-center gap-1 normal-case tracking-normal">
                  <GraduationCap size={13} aria-hidden="true" />
                  CEFR pathway
                </span>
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
            </div>
          </div>

          <div className="flex flex-col gap-2 lg:shrink-0 lg:items-end">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={openExportModal}
                className="btn btn-soft flex-1 sm:flex-none"
              >
                <Download size={15} aria-hidden="true" />
                Export PNG
              </button>
              <Link to={`/log?student=${student.id}`} className="btn btn-primary flex-1 sm:flex-none">
                <Plus size={16} aria-hidden="true" />
                Log session
              </Link>
            </div>
            <p className="max-w-[260px] text-[11px] leading-snug text-ink-mute lg:text-right">
              Preview a progress card, share it to Telegram or copy a 3-line recap. Private memos
              stay hidden by default.
            </p>
          </div>
        </div>

        {plannedNextTopic ? (
          <div className="relative mt-5 flex flex-col gap-1.5 rounded-2xl border border-sage-strong/30 bg-sage-soft/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-mute">
                <BookOpen size={12} aria-hidden="true" />
                Next lesson plan
              </p>
              <p className="mt-1 font-display text-[17px] font-medium leading-snug text-ink">
                {plannedNextTopic}
              </p>
            </div>
            {lastLessonTopic ? (
              <p className="shrink-0 text-[11.5px] leading-relaxed text-ink-soft sm:max-w-[42%] sm:text-right">
                <span className="text-ink-mute">Last taught:</span> {lastLessonTopic}
              </p>
            ) : null}
          </div>
        ) : lastLessonTopic ? (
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
        className="stagger density-grid grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
      >
        <StatCard
          label="Overall average"
          value={averageScore === null ? '—' : `${averageScore}%`}
          hint={overallBand ? overallBand.label : 'No assessments yet'}
          icon={TrendingUp}
        />
        <StatCard
          label="Sessions logged"
          value={scored.length}
          hint={
            scored.length > 0
              ? `${totalMinutes} minutes of micro-assessment${
                  ownSessions.length > scored.length
                    ? ` · ${ownSessions.length - scored.length} attendance-only`
                    : ''
                }`
              : ownSessions.length > 0
                ? `${ownSessions.length} attendance record${ownSessions.length === 1 ? '' : 's'} only`
                : 'Nothing logged yet'
          }
          icon={ClipboardList}
        />
        <StatCard
          label="Latest score"
          value={latestOverall === null ? '—' : `${latestOverall}%`}
          hint={
            latest
              ? `${formatRelativeDate(latest.date)} · ${skillsForSession(latest).join(' + ')}${
                  latestBand ? ` · ${latestBand.label}` : ''
                }`
              : 'Awaiting first session'
          }
          icon={Sparkles}
        />
        <StatCard
          label="Strongest skill"
          value={<span className="text-[24px] sm:text-[27px]">{strongest ? strongest.skill : '—'}</span>}
          hint={strongest ? `${strongest.average}% average` : 'Log a few skills to compare'}
          icon={Award}
        />
      </section>

      {/* Attendance & next lesson */}
      <section className="density-grid grid gap-4 md:grid-cols-2">
        <div className="glass card-pad flex h-full flex-col rounded-[28px]">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="eyebrow">Attendance</p>
              <h2 className="section-heading mt-1 font-display text-[22px] font-medium leading-tight text-ink">
                Present, late &amp; absences
              </h2>
            </div>
            <span className="text-xs text-ink-mute">
              {attendance.total} entr{attendance.total === 1 ? 'y' : 'ies'}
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
                      : `${sessionOverallPercentage(session)}%`}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <p className="mt-auto pt-4 text-[11px] leading-relaxed text-ink-mute">
            Attendance rate counts present and late entries. Excused and absent entries never
            affect score averages.
          </p>
        </div>

        <div className="glass card-pad flex h-full flex-col rounded-[28px]">
          <div>
            <p className="eyebrow">Planning</p>
            <h2 className="section-heading mt-1 font-display text-[22px] font-medium leading-tight text-ink">
              Next lesson &amp; focus
            </h2>
          </div>

          <div className="mt-3.5 rounded-2xl border border-line bg-input p-4">
            <p className="detail-label">Planned next topic</p>
            {plannedNextTopic ? (
              <p className="mt-1.5 font-display text-[19px] font-medium leading-snug text-ink">
                {plannedNextTopic}
              </p>
            ) : (
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-mute">
                No next topic yet — log a session to plan what comes next.
              </p>
            )}
          </div>

          <div className="mt-3 rounded-2xl border border-line bg-input p-4">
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
                {strongest.skill} ({strongest.average}%)
              </span>
              {focus.skill !== strongest.skill ? (
                <>
                  {' '}
                  · Focus next:{' '}
                  <span className="font-medium text-ink">
                    {focus.skill} ({focus.average}%)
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

      {/* Overall trend */}
      <section aria-label="Progress charts">
        <div className="glass card-pad flex h-full flex-col rounded-[28px]">
          <div>
            <p className="eyebrow">Score trend</p>
            <h2 className="section-heading mt-1 font-display text-[22px] font-medium leading-tight text-ink">
              Progress over time
            </h2>
            <p className="mt-1 text-xs text-ink-mute">
              {effectiveTrendFilter === 'All'
                ? 'Overall session percentage for every scored micro-assessment, oldest to newest.'
                : `${effectiveTrendFilter} percentage in sessions that assessed it.`}
            </p>
          </div>

          {availableSkills.length > 0 ? (
            <div className="mt-3.5 flex flex-wrap gap-1.5">
              {(['All', ...availableSkills] as TrendFilter[]).map((option) => {
                const active = effectiveTrendFilter === option
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={active}
                    data-skill={option === 'All' ? undefined : option}
                    onClick={() => setTrendFilter(option)}
                    className={classNames(
                      'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors duration-200',
                      active
                        ? 'border-transparent bg-sage-strong text-on-sage'
                        : 'border-line bg-input text-ink-soft hover:border-line-strong hover:text-ink',
                    )}
                  >
                    {option !== 'All' ? <SkillIcon skill={option} size={12} /> : null}
                    {option === 'All' ? 'All skills' : option}
                  </button>
                )
              })}
            </div>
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
                      <stop offset="0%" stopColor={palette.sage} stopOpacity={0.34} />
                      <stop offset="100%" stopColor={palette.sage} stopOpacity={0.02} />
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
                  <YAxis
                    domain={[0, 100]}
                    ticks={[0, 25, 50, 75, 100]}
                    tick={{ fill: palette.axis, fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    width={44}
                  />
                  <Tooltip
                    content={<TrendTooltip />}
                    cursor={{ stroke: palette.axis, strokeDasharray: '4 4', strokeOpacity: 0.7 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="score"
                    name="Percentage"
                    stroke={palette.sage}
                    strokeWidth={2.5}
                    fill={`url(#${trendGradientId})`}
                    dot={{ r: 3.5, fill: palette.dotFill, stroke: palette.sage, strokeWidth: 2 }}
                    activeDot={{ r: 5.5, fill: palette.sage, stroke: palette.tooltipBg, strokeWidth: 2 }}
                    animationDuration={800}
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
            <h2 className="section-heading mt-1 font-display text-[22px] font-medium leading-tight text-ink">
              Six-skill mastery
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-ink-mute">
              Each skill has its own accent, trend line, sub-skill mastery map and latest
              traffic-light cues. Skills without rated sub-skills stay muted as{' '}
              <span className="font-medium italic text-ink-soft">Unassessed</span> — never 0%.
            </p>
          </div>
          {rankedSkills.length === 0 ? (
            <span className="unassessed-label">Awaiting first assessment</span>
          ) : null}
        </div>

        <div className="density-grid grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {skillStats.map((item) => (
            <SkillMapCard key={item.skill} skill={item.skill} sessions={ownSessions} stat={item} />
          ))}
        </div>
      </section>

      {/* History */}
      <section aria-label="Session history">
        <div className="glass card-pad flex h-full flex-col rounded-[28px]">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="eyebrow">History</p>
              <h2 className="section-heading mt-1 font-display text-[22px] font-medium leading-tight text-ink">
                Session log
              </h2>
            </div>
            <span className="text-xs text-ink-mute">
              {filteredSessions.length} of {ownSessions.length} entr
              {ownSessions.length === 1 ? 'y' : 'ies'}
              {activeHistorySource !== 'All' ? ` · ${activeHistorySource}` : ''}
            </span>
          </div>

          {ownSessions.length > 0 ? (
            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-ink-mute">
                Class origin
              </span>
              <SourceFilterPills
                value={activeHistorySource}
                options={historySources}
                counts={historySourceCounts}
                onChange={setHistorySource}
                label="Filter session history by class origin"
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
                No sessions from {activeHistorySource}
              </p>
              <p className="mt-1 max-w-xs text-[13px] leading-relaxed text-ink-soft">
                {firstName} has no logged sessions with this class origin yet. Clear the filter to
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
                    : `Show all ${filteredSessions.length} entries`}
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

      {/* Progress card modal with live preview + PNG / Telegram actions */}
      {exportOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5">
          <button
            type="button"
            aria-label="Close progress card preview"
            onClick={closeExportModal}
            className="absolute inset-0 cursor-default bg-[var(--overlay)] backdrop-blur-[3px]"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="export-card-heading"
            className="glass-strong relative z-10 flex max-h-[94vh] w-full max-w-[860px] flex-col overflow-hidden rounded-[28px]"
          >
            <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
              <div className="min-w-0">
                <p className="eyebrow">Share progress</p>
                <h2
                  id="export-card-heading"
                  className="mt-0.5 font-display text-[22px] font-medium leading-tight text-ink"
                >
                  Progress card preview
                </h2>
                <p className="mt-1 max-w-xl text-[12px] leading-snug text-ink-mute">
                  Only assessed skills are shown. Internal error tags are never included, and
                  private teacher notes stay off unless you tick the box below.
                </p>
              </div>
              <button
                type="button"
                onClick={closeExportModal}
                disabled={exportBusy}
                aria-label="Close progress card preview"
                className="btn btn-ghost h-8 w-8 shrink-0 rounded-full px-0 py-0"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-auto bg-[var(--canvas)]/55 px-3 py-4 sm:px-6">
              <div className="mx-auto flex w-full max-w-[760px] flex-wrap items-center justify-between gap-2 pb-3">
                <span className="text-[12px] font-medium text-ink-soft">
                  Share language · student-facing recap &amp; card
                </span>
                <div role="group" aria-label="Share language" className="segmented w-auto">
                  {(['en', 'my'] as ShareLang[]).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      aria-pressed={shareLang === lang}
                      onClick={() => {
                        setShareLang(lang)
                        setShareNote(null)
                        setExportError(null)
                      }}
                      className={classNames('px-3 py-1.5 text-[12px]', lang === 'my' && 'font-myanmar')}
                    >
                      {SHARE_LANG_LABELS[lang]}
                    </button>
                  ))}
                </div>
              </div>
              <label className="mx-auto flex w-full max-w-[760px] cursor-pointer items-center justify-between gap-3 rounded-2xl border border-line bg-input px-3.5 py-2.5">
                <span className="text-[12px] leading-snug text-ink-soft">
                  Include private teacher notes on the card
                  {student.notes ? '' : ' (none saved for this student)'}
                </span>
                <input
                  type="checkbox"
                  checked={includeNotes}
                  disabled={!student.notes}
                  onChange={(event) => setIncludeNotes(event.target.checked)}
                  className="h-4 w-4 shrink-0 accent-[var(--sage-strong)] disabled:opacity-40"
                />
              </label>

              <div className="mt-3 overflow-x-auto pb-2">
                <div
                  ref={shareCardRef}
                  style={{
                    width: 760,
                    margin: '0 auto',
                    padding: 44,
                    boxSizing: 'border-box',
                    borderRadius: 34,
                    background:
                      'radial-gradient(520px 300px at 0% 0%, rgba(154,184,156,0.34), transparent 62%), radial-gradient(520px 300px at 100% 0%, rgba(236,178,164,0.30), transparent 62%), radial-gradient(520px 340px at 50% 100%, rgba(186,166,226,0.28), transparent 66%), linear-gradient(135deg, #fbf7f0 0%, #f1f6ef 50%, #f5eff7 100%)',
                    fontFamily: shareFontStack,
                    color: '#2b3038',
                  }}
                >
                  {/* Card header */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 16,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: 42,
                          height: 42,
                          borderRadius: 14,
                          background: 'linear-gradient(135deg, #8cae89 0%, #547653 100%)',
                          color: '#fbfdf9',
                          fontWeight: 800,
                          fontSize: 15,
                          letterSpacing: '-0.02em',
                        }}
                      >
                        SL
                      </span>
                      <div>
                        <p
                          style={{
                            margin: 0,
                            fontSize: 11,
                            letterSpacing: '0.16em',
                            textTransform: 'uppercase',
                            color: '#587756',
                            fontWeight: 700,
                          }}
                        >
                          SayarLog
                        </p>
                        <p style={{ margin: '2px 0 0', fontSize: 17, fontWeight: 600 }}>
                          {shareCopy.brandSubtitle}
                        </p>
                      </div>
                    </div>
                    <span
                      style={{
                        borderRadius: 999,
                        border: '1px solid rgba(70,76,68,0.16)',
                        background: 'rgba(255,253,248,0.76)',
                        padding: '6px 12px',
                        fontSize: 11.5,
                        color: '#5e665c',
                      }}
                    >
                      {formatDate(todayInputValue())}
                    </span>
                  </div>

                  {/* Student */}
                  <div style={{ marginTop: 26 }}>
                    <p
                      style={{
                        margin: 0,
                        fontSize: 32,
                        lineHeight: 1.12,
                        fontWeight: 700,
                        letterSpacing: '-0.02em',
                        color: '#262b33',
                      }}
                    >
                      {student.name}
                    </p>
                    {student.nameMy ? (
                      <p lang="my" style={{ margin: '6px 0 0', fontSize: 16, color: '#6c746a' }}>
                        {student.nameMy}
                      </p>
                    ) : null}
                    <div
                      style={{
                        marginTop: 14,
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 8,
                        fontSize: 12,
                        fontWeight: 600,
                      }}
                    >
                      <span
                        style={{
                          borderRadius: 999,
                          padding: '4px 10px',
                          background: '#dfe9d8',
                          color: '#445a3d',
                        }}
                      >
                        {shareCopy.cefr(student.level, student.subLevel)}
                      </span>
                      <span
                        style={{
                          borderRadius: 999,
                          padding: '4px 10px',
                          background: '#f4e4dc',
                          color: '#8b4f3f',
                        }}
                      >
                        {shareCopy.target(student.targetLevel)}
                      </span>
                      <span
                        style={{
                          borderRadius: 999,
                          padding: '4px 10px',
                          background: '#e7e2f2',
                          color: '#53467c',
                        }}
                      >
                        {school?.name ?? shareCopy.unassignedSchool}
                      </span>
                      <span
                        style={{
                          borderRadius: 999,
                          padding: '4px 10px',
                          background: '#f6edd8',
                          color: '#7a602c',
                        }}
                      >
                        {studentSource}
                      </span>
                    </div>
                  </div>

                  {/* Stats */}
                  <div
                    style={{
                      marginTop: 22,
                      display: 'grid',
                      gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                      gap: 10,
                    }}
                  >
                    {[
                      {
                        label: shareCopy.statLabels.average,
                        value: averageScore === null ? '—' : `${averageScore}%`,
                      },
                      {
                        label: shareCopy.statLabels.sessions,
                        value: String(scored.length),
                      },
                      {
                        label: shareCopy.statLabels.strongest,
                        value: strongest ? skillLabel(strongest.skill, shareLang) : '—',
                      },
                      {
                        label: shareCopy.statLabels.attendance,
                        value: attendance.rate === null ? '—' : `${attendance.rate}%`,
                      },
                    ].map((item) => (
                      <div
                        key={item.label}
                        style={{
                          borderRadius: 18,
                          border: '1px solid rgba(70,76,68,0.12)',
                          background: 'rgba(255,253,248,0.76)',
                          padding: '13px 14px 13px',
                        }}
                      >
                        <p
                          style={{
                            margin: 0,
                            fontSize: 10,
                            fontWeight: 700,
                            letterSpacing: '0.11em',
                            textTransform: 'uppercase',
                            color: '#7b8378',
                          }}
                        >
                          {item.label}
                        </p>
                        <p
                          style={{
                            margin: '6px 0 0',
                            fontSize: 21,
                            fontWeight: 700,
                            lineHeight: 1.1,
                            color: '#2b3038',
                          }}
                        >
                          {item.value}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Progress chart: assessed sessions */}
                  <div
                    style={{
                      marginTop: 22,
                      borderRadius: 20,
                      border: '1px solid rgba(94,109,184,0.20)',
                      background: 'rgba(255,253,248,0.70)',
                      padding: '16px 18px 14px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'baseline',
                        justifyContent: 'space-between',
                        gap: 10,
                      }}
                    >
                      <p
                        style={{
                          margin: 0,
                          fontSize: 10.5,
                          fontWeight: 700,
                          letterSpacing: '0.14em',
                          textTransform: 'uppercase',
                          color: '#5d6db8',
                        }}
                      >
                        {shareCopy.trendTitle}
                      </p>
                      <span style={{ fontSize: 11, color: '#7b8378' }}>
                        {shareCopy.trendNote(recentTrend.length)}
                      </span>
                    </div>

                    {recentTrend.length > 0 ? (
                      <div
                        style={{
                          marginTop: 12,
                          display: 'flex',
                          alignItems: 'flex-end',
                          justifyContent: 'space-around',
                          gap: 10,
                          height: 126,
                        }}
                      >
                        {recentTrend.map((point, index) => {
                          const isLatest = index === recentTrend.length - 1
                          return (
                            <div
                              key={`${point.label}-${index}`}
                              style={{
                                flex: '1 1 0',
                                maxWidth: 64,
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                gap: 5,
                                height: '100%',
                                justifyContent: 'flex-end',
                              }}
                            >
                              <span
                                style={{
                                  fontSize: 11,
                                  fontWeight: 700,
                                  color: isLatest ? '#3f4c8f' : '#6b7280',
                                }}
                              >
                                {point.score}%
                              </span>
                              <div
                                style={{
                                  width: '100%',
                                  height: 84,
                                  display: 'flex',
                                  alignItems: 'flex-end',
                                  justifyContent: 'center',
                                }}
                              >
                                <div
                                  style={{
                                    width: '62%',
                                    minWidth: 18,
                                    height: `${Math.max(7, Math.min(100, point.score))}%`,
                                    borderRadius: '8px 8px 4px 4px',
                                    background: isLatest
                                      ? 'linear-gradient(180deg, #7681c4 0%, #5d6db8 100%)'
                                      : 'linear-gradient(180deg, #c3cbea 0%, #aab4df 100%)',
                                  }}
                                />
                              </div>
                              <span style={{ fontSize: 9.5, color: '#7b8378', whiteSpace: 'nowrap' }}>
                                {point.label}
                              </span>
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <p style={{ margin: '10px 0 0', fontSize: 12, color: '#7b8378' }}>
                        {shareCopy.noTrend}
                      </p>
                    )}
                  </div>

                  {/* Skill map: assessed skills only */}
                  <div style={{ marginTop: 22 }}>
                    <p
                      style={{
                        margin: '0 0 10px',
                        fontSize: 11,
                        fontWeight: 700,
                        letterSpacing: '0.16em',
                        textTransform: 'uppercase',
                        color: '#587756',
                      }}
                    >
                      {shareCopy.assessedSkillsTitle}
                    </p>
                    {assessedSkills.length > 0 ? (
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                          gap: '10px 22px',
                        }}
                      >
                        {assessedSkills.map((stat) => {
                          const color = SHARE_SKILL_COLORS[stat.skill]
                          return (
                            <div key={stat.skill}>
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'baseline',
                                  justifyContent: 'space-between',
                                  gap: 8,
                                  fontSize: 12.5,
                                  fontWeight: 600,
                                }}
                              >
                                <span style={{ color: '#333a36' }}>
                                  {skillLabel(stat.skill, shareLang)}
                                </span>
                                <span style={{ color, fontWeight: 700 }}>{stat.average}%</span>
                              </div>
                              <div
                                style={{
                                  marginTop: 5,
                                  height: 8,
                                  borderRadius: 999,
                                  background: 'rgba(70,76,68,0.10)',
                                  overflow: 'hidden',
                                }}
                              >
                                <div
                                  style={{
                                    width: `${stat.average}%`,
                                    height: '100%',
                                    borderRadius: 999,
                                    background: color,
                                  }}
                                />
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <p
                        style={{
                          margin: 0,
                          borderRadius: 16,
                          border: '1px dashed rgba(70,76,68,0.2)',
                          padding: '12px 14px',
                          fontSize: 12,
                          color: '#7b8378',
                        }}
                      >
                        {shareCopy.noSkills}
                      </p>
                    )}
                  </div>

                  {/* Wins & next focus */}
                  <div
                    style={{
                      marginTop: 22,
                      display: 'grid',
                      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                      gap: 12,
                    }}
                  >
                    <div
                      style={{
                        borderRadius: 20,
                        border: '1px solid rgba(111,139,99,0.28)',
                        background: 'rgba(223,233,216,0.55)',
                        padding: '15px 18px',
                      }}
                    >
                      <p
                        style={{
                          margin: 0,
                          fontSize: 10.5,
                          fontWeight: 700,
                          letterSpacing: '0.14em',
                          textTransform: 'uppercase',
                          color: '#566b50',
                        }}
                      >
                        {shareCopy.winsTitle}
                      </p>
                      {topGreenWinDisplays.length > 0 ? (
                        <div style={{ marginTop: 9, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          {topGreenWinDisplays.map((win) => (
                            <span
                              key={win}
                              style={{
                                borderRadius: 999,
                                border: '1px solid rgba(111,139,99,0.32)',
                                background: 'rgba(255,255,252,0.72)',
                                padding: '4px 9px',
                                fontSize: 11.5,
                                color: '#3f4f3a',
                              }}
                            >
                              {win}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p style={{ margin: '8px 0 0', fontSize: 12, color: '#6a7467' }}>
                          {shareCopy.noWins}
                        </p>
                      )}
                    </div>

                    <div
                      style={{
                        borderRadius: 20,
                        border: '1px solid rgba(181,113,95,0.26)',
                        background: 'rgba(244,228,220,0.55)',
                        padding: '15px 18px',
                      }}
                    >
                      <p
                        style={{
                          margin: 0,
                          fontSize: 10.5,
                          fontWeight: 700,
                          letterSpacing: '0.14em',
                          textTransform: 'uppercase',
                          color: '#8b4f3f',
                        }}
                      >
                        {shareCopy.focusTitle}
                      </p>
                      <p
                        style={{
                          margin: '8px 0 0',
                          fontSize: 15,
                          fontWeight: 600,
                          lineHeight: 1.35,
                          color: '#3a2f2b',
                        }}
                      >
                        {localisedNextFocus ?? shareCopy.focusFallback}
                      </p>
                    </div>
                  </div>

                  {includeNotes && student.notes ? (
                    <div
                      style={{
                        marginTop: 12,
                        borderRadius: 20,
                        border: '1px solid rgba(70,76,68,0.14)',
                        background: 'rgba(255,253,248,0.72)',
                        padding: '14px 18px',
                      }}
                    >
                      <p
                        style={{
                          margin: 0,
                          fontSize: 10.5,
                          fontWeight: 700,
                          letterSpacing: '0.14em',
                          textTransform: 'uppercase',
                          color: '#7b8378',
                        }}
                      >
                        {shareCopy.notesTitle}
                      </p>
                      <p
                        style={{
                          margin: '6px 0 0',
                          fontSize: 12.5,
                          lineHeight: 1.55,
                          color: '#4b534b',
                          whiteSpace: 'pre-wrap',
                        }}
                      >
                        {student.notes}
                      </p>
                    </div>
                  ) : null}

                  <div
                    style={{
                      marginTop: 20,
                      borderTop: '1px solid rgba(70,76,68,0.14)',
                      paddingTop: 12,
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 12,
                      fontSize: 10.5,
                      color: '#81887d',
                    }}
                  >
                    <span>{shareCopy.footerLeft}</span>
                    <span>
                      {includeNotes && student.notes
                        ? shareCopy.footerNotesIncluded
                        : shareCopy.footerNotesOmitted}
                    </span>
                  </div>
                </div>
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
                    Copy a 3-line recap in one tap, or render the 760px card as a crisp 2× PNG.
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyRecap()}
                  title={telegramRecap}
                  className="btn btn-soft px-3.5 py-2 text-[12.5px]"
                >
                  {recapCopied ? (
                    <Check size={14} aria-hidden="true" />
                  ) : (
                    <Copy size={14} aria-hidden="true" />
                  )}
                  {recapCopied ? 'Recap copied' : 'Copy Telegram Recap'}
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
                <button
                  type="button"
                  onClick={() => void handleSendTelegram()}
                  disabled={exportBusy}
                  className="btn btn-primary px-3.5 py-2 text-[12.5px]"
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
          </div>
        </div>
      ) : null}

      {/* Toast confirmation for 1-tap Telegram recap copy */}
      <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[60] flex justify-center px-4">
        <AnimatePresence>
          {recapCopied ? (
            <motion.div
              role="status"
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.97 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="glass-strong flex items-center gap-2 rounded-full border-sage-strong/35 px-4 py-2.5 text-[12.5px] font-medium text-ink shadow-matte"
            >
              <CheckCircle2 size={15} className="text-sage-strong" aria-hidden="true" />
              Telegram recap copied — 3 lines, ready to paste
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </PageTransition>
  )
}
