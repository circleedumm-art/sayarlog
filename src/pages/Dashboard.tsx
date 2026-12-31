import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { MY_COPY } from '../lib/copy/my'
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  Download,
  Flame,
  Lightbulb,
  NotebookPen,
  Plus,
  RefreshCw,
  RotateCcw,
  School as SchoolIcon,
  Search,
  Settings,
  TrendingUp,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { BAND_CLASS, getScoreBand } from '../data/cefr'
import { collectSources, effectiveStudentSource, normalizeClassSource, resolveSchoolTag } from '../data/sources'
import { skillStyle } from '../data/skills'
import {
  overallAverage,
  scoredSessions,
  sessionOverallPercentage,
  sessionsForStudent,
  sessionsWithinDays,
  skillAverages,
  studentsNeedingDrilling,
  summarizeAttendance,
  summarizeSchools,
  summarizeStudent,
  teachingDayStreak,
} from '../lib/progress'
import { classesForDate, weekdayFor, weekdayLabel } from '../lib/schedule'
import { overdueHomework, pendingHomework } from '../lib/homework'
import { suggestNextTopic } from '../lib/nextTopicSuggestion'
import { getTeacherFirstName, getTeacherHonorific } from '../lib/honorific'
import { formatNumber } from '../lib/myanmarDigits'
import { usePreferences } from '../lib/preferences'
import { useData } from '../lib/store'
import { classNames, formatDate, todayInputValue } from '../lib/utils'
import { CEFR_LEVELS, type ClassSource, type SessionLog, type Student } from '../types'
import { AddStudentDialog } from '../components/AddStudentDialog'
import { Avatar } from '../components/Avatar'
import { EmptyState } from '../components/EmptyState'
import { InstallPrompt } from '../components/InstallPrompt'
import { KanoteDivider } from '../components/KanoteDivider'
import { OnboardingTutorial } from '../components/OnboardingTutorial'
import { PageHeader } from '../components/PageHeader'
import { PageLoader } from '../components/PageLoader'
import { PageTransition } from '../components/PageTransition'
import { SchoolCard } from '../components/SchoolCard'
import { SourceFilterPills } from '../components/SourceFilterPills'
import { StatCard, type CardTint } from '../components/StatCard'
import { StudentCard } from '../components/StudentCard'

const CARD_TINTS: CardTint[] = ['sage', 'coral', 'amber', 'indigo', 'plum']

interface SearchEntry {
  student: Student
  haystack: string
  topics: string[]
}

function topicMatches(topic: string, tokens: string[]): boolean {
  const lower = topic.toLowerCase()
  return tokens.some((token) => token.length > 1 && lower.includes(token))
}

function matchedTopicFor(own: SessionLog[], tokens: string[]): string | undefined {
  for (const session of own) {
    if (session.lessonTopic && topicMatches(session.lessonTopic, tokens)) return session.lessonTopic
    if (session.nextLessonTopic && topicMatches(session.nextLessonTopic, tokens)) {
      return session.nextLessonTopic
    }
    if (session.task && topicMatches(session.task, tokens)) return session.task
  }
  return undefined
}

const PRIORITY_LABEL = 'Priority learner'

export function DashboardPage() {
  const { students, schools, sessions, status, backend, cloudProfile } = useData()
  const { schoolTags, motionEnabled, myanmarNumerals } = usePreferences()
  const num = useCallback(
    (value: number | string) => formatNumber(value, myanmarNumerals),
    [myanmarNumerals],
  )
  const honorific = getTeacherHonorific(cloudProfile?.honorific)
  const teacherFirstName = getTeacherFirstName(cloudProfile?.displayName)
  const navigate = useNavigate()
  const streak = useMemo(
    () => teachingDayStreak(sessions, schools, students),
    [sessions, schools, students],
  )
  const location = useLocation()
  const searchRef = useRef<HTMLInputElement>(null)
  const studentsSectionRef = useRef<HTMLElement>(null)

  const [search, setSearch] = useState('')
  const [schoolFilter, setSchoolFilter] = useState<string | null>(null)
  const [sourceFilter, setSourceFilter] = useState<'All' | ClassSource>('All')
  const [reviewOnly, setReviewOnly] = useState(false)
  const [drillingOnly, setDrillingOnly] = useState(false)
  const [summaryOpen, setSummaryOpen] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)

  const flash = (location.state as { classLogged?: number } | null) ?? null

  // Press "/" anywhere (outside a field) to jump straight into search.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement | null
      const tag = target?.tagName?.toLowerCase()
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return
      }
      event.preventDefault()
      searchRef.current?.focus()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // Close the Progress Summary drawer with Escape.
  useEffect(() => {
    if (!summaryOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSummaryOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [summaryOpen])

  const activeFilter =
    schoolFilter && schools.some((school) => school.id === schoolFilter) ? schoolFilter : null
  const activeSource = sourceFilter === 'All' ? null : sourceFilter

  const schoolById = useMemo(() => new Map(schools.map((school) => [school.id, school])), [schools])

  const availableSources = useMemo(
    () => collectSources(schoolTags, ...students, ...schools),
    [schoolTags, students, schools],
  )

  const sourceCounts = useMemo(() => {
    const counts: Record<string, number> = { All: students.length }
    students.forEach((student) => {
      const source = effectiveStudentSource(student, schoolById.get(student.schoolId))
      counts[source] = (counts[source] ?? 0) + 1
    })
    return counts
  }, [students, schoolById])

  const schoolSummaries = useMemo(
    () => summarizeSchools(schools, students, sessions),
    [schools, students, sessions],
  )

  const filteredSchoolSummaries = useMemo(
    () =>
      schoolSummaries.filter(
        (summary) =>
          sourceFilter === 'All' || normalizeClassSource(summary.school.source) === sourceFilter,
      ),
    [schoolSummaries, sourceFilter],
  )

  const summariesByStudent = useMemo(() => {
    const map = new Map<string, ReturnType<typeof summarizeStudent>>()
    students.forEach((student) => {
      map.set(student.id, summarizeStudent(student, sessionsForStudent(sessions, student.id)))
    })
    return map
  }, [students, sessions])

  // "Needs Review": the latest scored session had a red traffic light or scored under 65%.
  const needsReviewIds = useMemo(() => {
    const ids = new Set<string>()
    summariesByStudent.forEach((summary, id) => {
      const latest = summary.latest
      if (!latest) return
      const hasRed = (latest.subskillChecks ?? []).some((check) => check.rating === 'red')
      if (hasRed || sessionOverallPercentage(latest) < 65) ids.add(id)
    })
    return ids
  }, [summariesByStudent])

  // "Needs Drilling": 2+ consecutive red ratings on any sub-skill across recent sessions.
  const drillingIds = useMemo(() => studentsNeedingDrilling(sessions), [sessions])

  // Pre-built searchable text per student, including every lesson topic logged.
  const searchIndex = useMemo<SearchEntry[]>(
    () =>
      students.map((student) => {
        const school = schoolById.get(student.schoolId)
        const own = sessionsForStudent(sessions, student.id)
        const ownTopics = own.flatMap((session) =>
          [session.lessonTopic, session.nextLessonTopic, session.task].filter(
            (value): value is string => Boolean(value),
          ),
        )
        const topics = [
          ...new Set(
            [student.nextLessonTopic, ...ownTopics].filter((value): value is string => Boolean(value)),
          ),
        ]
        const haystack = [
          student.name,
          student.nameMy ?? '',
          school?.name ?? '',
          school?.description ?? '',
          student.level,
          student.targetLevel,
          student.occupation ?? '',
          student.learningGoal ?? '',
          student.age ? String(student.age) : '',
          effectiveStudentSource(student, school),
          resolveSchoolTag(effectiveStudentSource(student, school), schoolTags).label,
          school?.source ?? '',
          school ? resolveSchoolTag(school.source, schoolTags).label : '',
          ...(student.focusSkills ?? []),
          student.notes ?? '',
          ...topics,
        ]
          .join(' ')
          .toLowerCase()
        return { student, haystack, topics }
      }),
    [students, sessions, schoolById, schoolTags],
  )

  const queryTokens = useMemo(
    () =>
      search
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean),
    [search],
  )

  const matchedTopics = useMemo(() => {
    const map = new Map<string, string>()
    if (queryTokens.length === 0) return map
    searchIndex.forEach((entry) => {
      const topic = matchedTopicFor(
        sessionsForStudent(sessions, entry.student.id),
        queryTokens,
      )
      if (topic) map.set(entry.student.id, topic)
    })
    return map
  }, [searchIndex, queryTokens, sessions])

  const filteredStudents = useMemo(() => {
    return students.filter((student) => {
      if (activeFilter && student.schoolId !== activeFilter) return false
      const school = schoolById.get(student.schoolId)
      const source = effectiveStudentSource(student, school)
      if (sourceFilter !== 'All' && source !== sourceFilter) return false
      if (reviewOnly && !needsReviewIds.has(student.id)) return false
      if (drillingOnly && !drillingIds.has(student.id)) return false
      if (queryTokens.length === 0) return true
      const entry = searchIndex.find((item) => item.student.id === student.id)
      if (!entry) return false
      return queryTokens.every((token) => entry.haystack.includes(token))
    })
  }, [
    students,
    activeFilter,
    queryTokens,
    schoolById,
    sourceFilter,
    reviewOnly,
    needsReviewIds,
    drillingOnly,
    drillingIds,
    searchIndex,
  ])

  const overview = useMemo(() => {
    const levels = new Set(students.map((student) => student.level))
    const scored = scoredSessions(sessions)
    return {
      overallAverage: overallAverage(sessions),
      recentSessions: sessionsWithinDays(scored, 7).length,
      scoredCount: scored.length,
      attendanceOnlyCount: sessions.length - scored.length,
      levelCount: levels.size,
    }
  }, [students, sessions])

  const todayIso = todayInputValue()
  const todayClasses = useMemo(
    () => classesForDate(todayIso, schools, students, sessions),
    [todayIso, schools, students, sessions],
  )
  const todayLoggedCount = todayClasses.filter((entry) => entry.logged).length

  const summarySkills = useMemo(() => skillAverages(sessions), [sessions])
  const summaryAttendance = useMemo(() => summarizeAttendance(sessions), [sessions])
  const summaryLevels = useMemo(() => {
    const tally = new Map<string, number>()
    students.forEach((student) => {
      tally.set(student.level, (tally.get(student.level) ?? 0) + 1)
    })
    return CEFR_LEVELS.map((level) => ({ level, count: tally.get(level) ?? 0 })).filter(
      (item) => item.count > 0,
    )
  }, [students])
  const reviewStudents = useMemo(
    () => students.filter((student) => needsReviewIds.has(student.id)),
    [students, needsReviewIds],
  )

  const homeworkSummary = useMemo(() => {
    let pending = 0
    let overdue = 0
    const withHomework: Student[] = []
    students.forEach((student) => {
      const pendingItems = pendingHomework(student.homework, todayIso)
      if (pendingItems.length > 0) {
        pending += pendingItems.length
        withHomework.push(student)
      }
      overdue += overdueHomework(student.homework, todayIso).length
    })
    return { pending, overdue, withHomework }
  }, [students, todayIso])

  const carryoverStudent =
    homeworkSummary.withHomework[0] ?? reviewStudents[0] ?? students[0]
  const suggestionStudent = reviewStudents[0] ?? students[0]
  const dashboardSuggestion = useMemo(
    () =>
      suggestionStudent ? suggestNextTopic(suggestionStudent, sessions, todayIso) : null,
    [suggestionStudent, sessions, todayIso],
  )

  const closeDialog = useCallback(() => setDialogOpen(false), [])

  if (status === 'loading') {
    return <PageLoader label="Syncing your students and groups…" />
  }

  const overallBand = overview.overallAverage === null ? null : getScoreBand(overview.overallAverage)
  const activeSchoolName = activeFilter ? schoolById.get(activeFilter)?.name : null
  const hasAnyFilters =
    Boolean(search.trim()) ||
    activeFilter !== null ||
    sourceFilter !== 'All' ||
    reviewOnly ||
    drillingOnly
  const searching = queryTokens.length > 0
  const onlyDrilling =
    drillingOnly && !reviewOnly && !searching && activeFilter === null && sourceFilter === 'All'
  const onlyReview =
    reviewOnly && !drillingOnly && !searching && activeFilter === null && sourceFilter === 'All'
  const todayWeekday = weekdayLabel(weekdayFor(todayIso))

  const clearAllFilters = () => {
    setSearch('')
    setSchoolFilter(null)
    setSourceFilter('All')
    setReviewOnly(false)
    setDrillingOnly(false)
  }

  const focusStudentDirectory = () => {
    studentsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    window.setTimeout(() => searchRef.current?.focus({ preventScroll: true }), 350)
  }

  return (
    <PageTransition className="density-stack">
      <div className="flex flex-wrap items-center gap-2.5">
        <p className="text-[13px] text-ink-soft">
          Mingalabar,{' '}
          <span className="font-medium text-ink">
            {honorific.en} /{' '}
            <span lang="my" className="font-myanmar my-safe">
              {honorific.my}
            </span>
          </span>
          {teacherFirstName ? ` ${teacherFirstName}` : ''}
        </p>
        <KanoteDivider className="h-3 w-28 text-[var(--accent-primary)] opacity-60 sm:w-36" />
      </div>

      <PageHeader
        eyebrow={
          <>
            <span>Dashboard</span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-normal normal-case tracking-normal text-ink-mute">
              <span className="h-1 w-1 rounded-full bg-current opacity-60" aria-hidden="true" />
              {backend === 'cloud' ? 'Synced with Firestore' : 'Guest mode · Saved on this device'}
            </span>
          </>
        }
        title="Students & Groups"
        subtitle="One calm view of every learner — today's classes, instant search across names, groups, school tags, levels, focus skills and lesson topics."
        actions={
          <>
            <button
              type="button"
              onClick={() => setDialogOpen(true)}
              className="btn btn-soft flex-1 sm:flex-none"
            >
              <UserPlus size={15} aria-hidden="true" />
              Add student
            </button>
            <Link to="/log" className="btn btn-primary flex-1 sm:flex-none">
              <Plus size={16} aria-hidden="true" />
              Log session
            </Link>
          </>
        }
      />

      {students.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          {dashboardSuggestion && suggestionStudent ? (
            <p className="min-w-0 flex-1 truncate text-[12px] text-ink-mute">
              <Lightbulb size={12} className="mr-1 inline text-sage-strong" aria-hidden="true" />
              Next up for{' '}
              <span className="font-medium text-ink-soft">
                {suggestionStudent.name.split(' ')[0]}
              </span>
              : {dashboardSuggestion.topic}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={!suggestionStudent}
              title={
                suggestionStudent
                  ? `Open /log for ${suggestionStudent.name} with the suggested next topic`
                  : 'Add a student first'
              }
              onClick={() => {
                if (suggestionStudent) navigate(`/log?student=${suggestionStudent.id}`)
              }}
              className="btn btn-ghost px-2.5 py-1.5 text-[11.5px]"
            >
              <Lightbulb size={12} aria-hidden="true" />
              Suggest next topic
            </button>
            <button
              type="button"
              disabled={!carryoverStudent}
              title={
                carryoverStudent
                  ? `Open /log for ${carryoverStudent.name} at the carryover strip`
                  : 'Nothing to carry over yet'
              }
              onClick={() => {
                if (carryoverStudent) {
                  navigate(`/log?student=${carryoverStudent.id}#log-carryover`)
                }
              }}
              className="btn btn-ghost px-2.5 py-1.5 text-[11.5px]"
            >
              <RotateCcw size={12} aria-hidden="true" />
              Jump to carryover
            </button>
            <button
              type="button"
              disabled={!suggestionStudent}
              title={
                suggestionStudent
                  ? `Open the progress card export for ${suggestionStudent.name}`
                  : 'Add a student first'
              }
              onClick={() => {
                if (suggestionStudent) {
                  navigate(`/students/${suggestionStudent.id}?export=overall`)
                }
              }}
              className="btn btn-ghost px-2.5 py-1.5 text-[11.5px]"
            >
              <Download size={12} aria-hidden="true" />
              Export PNG
            </button>
          </div>
        </div>
      ) : null}

      {homeworkSummary.pending > 0 ? (
        <button
          type="button"
          onClick={() => navigate('/log')}
          className="glass flex flex-wrap items-center gap-2 rounded-2xl border-amber/40 px-4 py-2.5 text-left text-[12px] text-ink-soft transition-colors hover:border-amber"
        >
          <NotebookPen size={14} className="text-amber" aria-hidden="true" />
          <span>
            <span className="font-medium text-ink">
              {homeworkSummary.pending} homework item{homeworkSummary.pending === 1 ? '' : 's'} pending
            </span>
            {homeworkSummary.overdue > 0
              ? ` · ${homeworkSummary.overdue} overdue`
              : ' · carried forward to the next class'}
          </span>
        </button>
      ) : null}

      {flash?.classLogged ? (
        <div
          role="status"
          className="glass flex items-start gap-3 rounded-2xl border-sage-strong/40 px-4 py-3 text-[13px] text-ink-soft"
        >
          <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-sage-strong" aria-hidden="true" />
          <p className="flex-1 leading-relaxed">
            Class register saved for {num(flash.classLogged)} student
            {flash.classLogged === 1 ? '' : 's'} — scores and attendance are now on each profile.
          </p>
          <button
            type="button"
            onClick={() => navigate(location.pathname, { replace: true, state: null })}
            aria-label="Dismiss message"
            className="-m-1 rounded-full p-1 text-ink-mute transition-colors hover:bg-sage-soft hover:text-ink"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {students.length === 0 || schools.length === 0 || sessions.length === 0 ? (
        <OnboardingTutorial onAddStudent={() => setDialogOpen(true)} />
      ) : null}

      <InstallPrompt />

      {/* Overview */}
      <section
        aria-label="Programme overview"
        className="density-grid grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5"
      >
        <StatCard
          label="Students"
          value={num(students.length)}
          tint="sage"
          hint={`Across ${num(schools.length)} group${schools.length === 1 ? '' : 's'} · ${num(overview.levelCount)} CEFR level${overview.levelCount === 1 ? '' : 's'}`}
          icon={Users}
          onClick={focusStudentDirectory}
          ariaLabel={`Students: ${num(students.length)}. Jump to the Student Directory search.`}
        />
        <StatCard
          label="Groups"
          value={num(schools.length)}
          tint="indigo"
          hint={
            schools.length > 0
              ? schoolSummaries
                  .slice(0, 2)
                  .map((summary) => summary.school.name)
                  .join(' · ')
              : 'Add a group in Settings'
          }
          icon={SchoolIcon}
          onClick={() => navigate('/settings#groups')}
          ariaLabel={`Groups: ${num(schools.length)}. Open group management in Settings.`}
        />
        <StatCard
          label="Teaching-day streak"
          value={num(streak.current)}
          tint="coral"
          hint={
            streak.current === 0
              ? 'Log a session on a teaching day to start it'
              : `${streak.loggedToday ? 'Logged today' : streak.todayIsTeachingDay ? 'Scheduled today — still open' : 'Rest day — streak safe'} · Best ${num(streak.best)}`
          }
          icon={Flame}
          onClick={() => navigate('/calendar')}
          ariaLabel={`Teaching-day streak: ${num(streak.current)} consecutive teaching days. Off-days never break it. Open calendar.`}
        />
        <StatCard
          label="Sessions logged"
          value={num(sessions.length)}
          tint="amber"
          hint={`${num(overview.scoredCount)} scored · ${num(overview.recentSessions)} in the last 7 days${
            overview.attendanceOnlyCount > 0 ? ` · ${num(overview.attendanceOnlyCount)} attendance-only` : ''
          }`}
          icon={ClipboardList}
          onClick={() => navigate('/history')}
          ariaLabel={`Sessions logged: ${num(sessions.length)}. Open session history.`}
        />
        <StatCard
          label="Overall readiness"
          value={overallBand ? overallBand.label : '—'}
          tint="plum"
          hint={
            overallBand
              ? `Qualitative band · ${num(overview.scoredCount)} assessment${overview.scoredCount === 1 ? '' : 's'}`
              : 'Log a scored session to see the band'
          }
          icon={TrendingUp}
          onClick={() => setSummaryOpen(true)}
          ariaLabel={`Overall readiness: ${overallBand ? overallBand.label : 'not available'}. Open Progress Summary.`}
        />
      </section>

      {/* Today's Classes */}
      <section
        aria-labelledby="today-classes-heading"
        className="glass card-pad rounded-[28px]"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="skill-tile h-9 w-9" data-skill="Listening">
              <CalendarDays size={16} aria-hidden="true" />
            </span>
            <div>
              <p className="eyebrow">Schedule</p>
              <h2
                id="today-classes-heading"
                className="section-heading mt-0.5 font-display text-[20px] font-semibold leading-tight text-ink"
              >
                Today&apos;s Classes
              </h2>
              <p className="mt-0.5 text-[12px] text-ink-mute">
                {todayWeekday} · {formatDate(todayIso)}
                {todayClasses.length > 0
                  ? ` · ${num(todayClasses.length)} class${todayClasses.length === 1 ? '' : 'es'} · ${num(todayLoggedCount)} logged`
                  : ''}
              </p>
            </div>
          </div>
          <Link to="/calendar" className="btn btn-soft px-3 py-1.5 text-[12px]">
            <CalendarDays size={13} aria-hidden="true" />
            Open calendar
          </Link>
        </div>

        {todayClasses.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-line bg-input px-4 py-4 text-[12.5px] leading-relaxed text-ink-mute">
            No classes scheduled for today. Add a weekly pattern like{' '}
            <span className="font-medium text-ink-soft">&ldquo;Mon &amp; Wed · 9:00 AM&rdquo;</span>{' '}
            to a group in{' '}
            <Link to="/settings#groups" className="font-medium text-sage-strong underline">
              Settings → Groups
            </Link>{' '}
            or to a learner&apos;s schedule to see them here.
          </p>
        ) : (
          <ul className="mt-4 grid gap-2.5 lg:grid-cols-2">
            {todayClasses.map((entry) => {
              const isSchool = entry.kind === 'school'
              const title = isSchool
                ? `${entry.school?.name ?? 'Group'} session`
                : `${entry.student?.name ?? 'Student'} session`
              const people = isSchool
                ? entry.attendees.map((student) => student.name).join(', ')
                : entry.school?.name ?? 'No group'
              return (
                <li
                  key={entry.id}
                  className="flex flex-col gap-2.5 rounded-2xl border border-line bg-input px-3.5 py-3 transition-colors hover:border-line-strong sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <div className="flex w-[74px] shrink-0 flex-col items-start">
                      <span className="inline-flex items-center gap-1 text-[13px] font-semibold tabular-nums text-ink">
                        <Clock size={12} className="text-sage-strong" aria-hidden="true" />
                        {entry.timeLabel ?? 'TBD'}
                      </span>
                      {entry.timezone ? (
                        <span className="mt-0.5 rounded-full bg-sage-soft px-1.5 py-0.5 text-[10px] font-semibold text-sage-strong">
                          {entry.timezone}
                        </span>
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-1.5 text-[13px] font-semibold text-ink">
                        <span className="truncate">{title}</span>
                        <span
                          className={classNames(
                            'chip shrink-0 px-2 py-0.5 text-[10.5px]',
                            entry.logged
                              ? 'border-sage-strong/40 text-sage-strong'
                              : 'border-dashed text-ink-mute',
                          )}
                        >
                          {entry.logged
                            ? 'Logged'
                            : `${num(entry.loggedCount)}/${num(entry.total)} logged`}
                        </span>
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-ink-soft">
                        {people}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-ink-mute">{entry.schedule}</p>
                    </div>
                  </div>
                  <Link
                    to={entry.logHref}
                    className="btn btn-primary shrink-0 self-start px-3 py-1.5 text-[12px] sm:self-center"
                  >
                    <Plus size={13} aria-hidden="true" />
                    Log Session
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {/* School tag filter */}
      <section
        aria-label="School tag filter"
        className="glass flex flex-col gap-3 rounded-2xl px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-ink-mute">
            School tag
          </span>
          <SourceFilterPills
            value={sourceFilter}
            options={availableSources}
            counts={sourceCounts}
            onChange={(next) => {
              setSourceFilter(next)
              setSchoolFilter(null)
            }}
            label="Filter dashboard by school tag"
          />
        </div>
        {activeSource ? (
          <button
            type="button"
            onClick={() => setSourceFilter('All')}
            className="inline-flex items-center gap-1 self-start rounded-full bg-sage-soft px-2.5 py-1 text-[11px] font-medium text-sage-strong transition-colors hover:bg-sage-strong hover:text-on-sage sm:self-auto"
          >
            Showing {resolveSchoolTag(activeSource, schoolTags).emoji}{' '}
            {resolveSchoolTag(activeSource, schoolTags).label}
            <X size={11} aria-hidden="true" />
          </button>
        ) : (
          <span className="text-[11.5px] text-ink-mute">
            Filter learners and groups by school tag
          </span>
        )}
      </section>

      {/* Groups */}
      <section aria-labelledby="schools-heading" className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <h2
              id="schools-heading"
              className="section-heading font-display text-[20px] font-semibold leading-tight text-ink"
            >
              Groups
            </h2>
            <span className="text-xs text-ink-mute">
              {activeSource
                ? `${num(filteredSchoolSummaries.length)} of ${num(schools.length)} groups under ${resolveSchoolTag(activeSource, schoolTags).label}`
                : `${num(schools.length)} total · select a group to filter students`}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/settings#groups" className="btn btn-ghost px-3 py-1.5 text-[12px]">
              <Settings size={13} aria-hidden="true" />
              Manage groups
            </Link>
            <button
              type="button"
              onClick={() => setSchoolFilter(null)}
              aria-pressed={activeFilter === null}
              className={classNames(
                'rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors duration-200',
                activeFilter === null
                  ? 'border-line bg-sage-soft text-sage-strong'
                  : 'border-line text-ink-soft hover:border-line-strong hover:text-ink',
              )}
            >
              All groups
            </button>
          </div>
        </div>

        {schools.length === 0 ? (
          <p className="glass rounded-2xl px-4 py-4 text-[13px] text-ink-soft">
            No groups yet.{' '}
            <Link to="/settings#groups" className="font-medium text-sage-strong underline">
              Add your first group in Settings
            </Link>{' '}
            to start organising students and class registers.
          </p>
        ) : filteredSchoolSummaries.length === 0 ? (
          <p className="glass rounded-2xl px-4 py-4 text-[13px] text-ink-soft">
            No groups under {resolveSchoolTag(activeSource, schoolTags).label}. Clear the school-tag filter to see every group.
          </p>
        ) : (
          <div className="density-grid grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
            {filteredSchoolSummaries.map((summary, index) => (
              <SchoolCard
                key={summary.school.id}
                summary={summary}
                tint={CARD_TINTS[index % CARD_TINTS.length]}
                active={activeFilter === summary.school.id}
                onSelect={() =>
                  setSchoolFilter((previous) =>
                    previous === summary.school.id ? null : summary.school.id,
                  )
                }
              />
            ))}
          </div>
        )}
      </section>

      {/* Students */}
      <section
        ref={studentsSectionRef}
        id="students-directory"
        aria-labelledby="students-heading"
        className="scroll-mt-24 space-y-4"
      >
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <h2
                id="students-heading"
                className="section-heading font-display text-[20px] font-semibold leading-tight text-ink"
              >
                Student Directory
              </h2>
              <span className="text-xs text-ink-mute" aria-live="polite">
                {num(filteredStudents.length)} of {num(students.length)}
              </span>
            </div>
            {activeSchoolName || activeSource || searching || reviewOnly || drillingOnly ? (
              <p className="mt-1 flex flex-wrap items-center gap-2 text-[12.5px] text-ink-soft">
                {activeSchoolName ? <>Showing {activeSchoolName}</> : <>Showing all groups</>}
                {activeSource ? (
                  <span className="accent-pill">
                    Tag: {resolveSchoolTag(activeSource, schoolTags).label}
                  </span>
                ) : null}
                {reviewOnly ? (
                  <span className="accent-pill" data-accent="tertiary">
                    Needs review
                  </span>
                ) : null}
                {drillingOnly ? (
                  <span className="accent-pill" data-accent="tertiary">
                    Needs drilling
                  </span>
                ) : null}
                {searching ? (
                  <span className="chip px-2 py-0.5 text-[11px]">Search: {search.trim()}</span>
                ) : null}
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setReviewOnly((previous) => !previous)}
              aria-pressed={reviewOnly}
              title="Learners whose latest scored session had a red traffic light or scored under 65%"
              className={classNames(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors duration-200',
                reviewOnly
                  ? 'border-[var(--warm)] bg-[color-mix(in_srgb,var(--warm)_18%,transparent)] text-ink'
                  : 'border-line bg-input text-ink-soft hover:border-line-strong hover:text-ink',
              )}
            >
              <AlertTriangle
                size={13}
                className={reviewOnly ? 'text-[var(--warm)]' : 'text-ink-mute'}
                aria-hidden="true"
              />
              Needs Review
              <span className="rounded-full bg-sage-soft px-1.5 text-[10.5px] font-semibold tabular-nums text-sage-strong">
                {num(needsReviewIds.size)}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setDrillingOnly((previous) => !previous)}
              aria-pressed={drillingOnly}
              title="Learners with 2+ consecutive red ratings on the same sub-skill across recent sessions"
              className={classNames(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors duration-200',
                drillingOnly
                  ? 'border-[var(--tl-red)] bg-[color-mix(in_srgb,var(--tl-red)_18%,transparent)] text-ink'
                  : 'border-line bg-input text-ink-soft hover:border-line-strong hover:text-ink',
              )}
            >
              <RefreshCw
                size={13}
                className={drillingOnly ? 'text-[var(--tl-red)]' : 'text-ink-mute'}
                aria-hidden="true"
              />
              Needs Drilling
              <span className="rounded-full bg-sage-soft px-1.5 text-[10.5px] font-semibold tabular-nums text-sage-strong">
                {num(drillingIds.size)}
              </span>
            </button>
          </div>
        </div>

        {/* Instant search — directly above the student grid */}
        <div aria-label="Search" className="glass hero-panel card-pad rounded-[26px]">
          <div className="relative">
            <Search
              size={19}
              aria-hidden="true"
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sage-strong"
            />
            <label htmlFor="student-search" className="sr-only">
              Search students, groups, school tags, levels, focus skills and lesson topics
            </label>
            <input
              ref={searchRef}
              id="student-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') setSearch('')
                if (event.key === 'Enter' && filteredStudents.length === 1) {
                  navigate(`/students/${filteredStudents[0].id}`)
                }
              }}
              placeholder={MY_COPY.ui.searchPlaceholder}
              className="field !rounded-2xl !border-line-strong/70 !bg-glass-strong py-3 pl-12 pr-24 text-[15px] shadow-soft"
              autoComplete="off"
            />
            <div className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1.5">
              {search ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('')
                    searchRef.current?.focus()
                  }}
                  aria-label="Clear search"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-mute transition-colors hover:bg-sage-soft hover:text-ink"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              ) : (
                <kbd className="hidden rounded-lg border border-line bg-input px-1.5 py-0.5 text-[10.5px] font-medium text-ink-mute sm:inline-block">
                  /
                </kbd>
              )}
            </div>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1 text-[12px] text-ink-mute">
            {searching ? (
              <span aria-live="polite">
                <span className="font-semibold text-ink">{num(filteredStudents.length)}</span> of{' '}
                {num(students.length)} student{students.length === 1 ? '' : 's'} match{' '}
                <span className="font-medium text-ink-soft">“{search.trim()}”</span>
              </span>
            ) : (
              <span>
                Searches names in English &amp; Burmese, groups, school tags, CEFR levels, focus
                skills, occupations, learning goals and every logged lesson topic.
              </span>
            )}
            {hasAnyFilters ? (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex items-center gap-1 rounded-full bg-sage-soft px-2.5 py-1 text-[11px] font-medium text-sage-strong transition-colors hover:bg-sage-strong hover:text-on-sage"
              >
                Clear search &amp; filters
                <X size={11} aria-hidden="true" />
              </button>
            ) : null}
          </div>

          {/* Compact instant results strip */}
          {searching ? (
            <div
              role="region"
              aria-label="Instant search results"
              className="mt-3 rounded-2xl border border-line bg-input p-1.5"
            >
              {filteredStudents.length === 0 ? (
                <p className="px-2.5 py-2 text-[12.5px] leading-relaxed text-ink-mute">
                  No learner matches “{search.trim()}”. Try a shorter name, a group, a school tag,
                  a CEFR level or a lesson topic.
                </p>
              ) : (
                <>
                  <ul className="divide-y divide-line">
                    {filteredStudents.slice(0, 6).map((student) => {
                      const school = schoolById.get(student.schoolId)
                      const topic = matchedTopics.get(student.id)
                      const review = needsReviewIds.has(student.id)
                      return (
                        <li
                          key={student.id}
                          className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 px-2 py-2"
                        >
                          <Avatar name={student.name} size="xs" />
                          <div className="min-w-0 flex-1">
                            <p className="flex flex-wrap items-center gap-x-1.5 text-[13px] font-semibold leading-tight text-ink">
                              <span className="truncate">{student.name}</span>
                              <span className="text-[11px] font-medium text-ink-mute">
                                {student.level}
                              </span>
                              {review ? (
                                <span
                                  className="inline-flex items-center gap-0.5 rounded-full bg-[color-mix(in_srgb,var(--warm)_18%,transparent)] px-1.5 py-0.5 text-[10px] font-semibold text-ink-soft"
                                  title={PRIORITY_LABEL}
                                >
                                  <AlertTriangle size={9} aria-hidden="true" />
                                  Review
                                </span>
                              ) : null}
                            </p>
                            <p className="mt-0.5 truncate text-[11px] text-ink-mute">
                              {school?.name ?? 'No group'}
                              {topic ? ` · Topic: ${topic}` : ''}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <Link
                              to={`/log?student=${student.id}&duration=90`}
                              className="btn btn-primary px-2.5 py-1.5 text-[11.5px]"
                              aria-label={`Log 90 minutes for ${student.name}`}
                            >
                              Log 90m
                            </Link>
                            <Link
                              to={`/students/${student.id}`}
                              className="btn btn-soft px-2.5 py-1.5 text-[11.5px]"
                              aria-label={`Open profile for ${student.name}`}
                            >
                              Profile
                            </Link>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                  <p className="flex items-center justify-between gap-2 px-2.5 pb-1 pt-1.5 text-[11px] text-ink-mute">
                    <span>
                      {filteredStudents.length > 6
                        ? `+${num(filteredStudents.length - 6)} more match${filteredStudents.length - 6 === 1 ? '' : 'es'} in the grid below`
                        : 'Showing every match'}
                    </span>
                    <span className="inline-flex items-center gap-0.5">
                      Log 90m opens a session with 90 minutes pre-filled
                    </span>
                  </p>
                </>
              )}
            </div>
          ) : null}
        </div>

        {filteredStudents.length === 0 ? (
          <EmptyState
            icon={searching ? Search : Users}
            title={
              students.length === 0
                ? 'No students yet'
                : onlyReview
                  ? 'No learners need review right now'
                  : onlyDrilling
                    ? 'No learners need drilling right now'
                    : 'No students match'
            }
            description={
              students.length === 0
                ? 'Add your first learner to start recording micro-assessments and watching their CEFR progress take shape.'
                : onlyReview
                  ? 'Every learner’s latest scored session is green or at 65% and above. Turn off Needs Review to see the full directory.'
                  : onlyDrilling
                    ? 'No learner has two consecutive red ratings on the same sub-skill. Turn off Needs Drilling to see the full directory.'
                    : 'Try a different name, group, school tag, CEFR level, focus skill or lesson topic — or clear the search and filters to see everyone again.'
            }
            action={
              students.length === 0 ? (
                <button
                  type="button"
                  onClick={() => setDialogOpen(true)}
                  className="btn btn-primary"
                >
                  <UserPlus size={15} aria-hidden="true" />
                  Add a student
                </button>
              ) : hasAnyFilters ? (
                <button type="button" onClick={clearAllFilters} className="btn btn-soft">
                  Clear search &amp; filters
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="density-grid grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
            {filteredStudents.map((student, index) => (
              <StudentCard
                key={student.id}
                student={student}
                tint={CARD_TINTS[index % CARD_TINTS.length]}
                school={schoolById.get(student.schoolId)}
                matchedTopic={matchedTopics.get(student.id)}
                summary={
                  summariesByStudent.get(student.id) ??
                  summarizeStudent(student, sessionsForStudent(sessions, student.id))
                }
              />
            ))}
          </div>
        )}
      </section>

      {/* Progress Summary drawer */}
      <AnimatePresence>
        {summaryOpen ? (
          <motion.div
            className="fixed inset-0 z-50 flex justify-end"
            initial={motionEnabled ? { opacity: 0 } : false}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: motionEnabled ? 0.18 : 0 }}
          >
            <button
              type="button"
              aria-label="Close Progress Summary"
              onClick={() => setSummaryOpen(false)}
              className="absolute inset-0 cursor-default bg-[rgba(22,24,20,0.38)] backdrop-blur-[2px]"
            />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-labelledby="summary-heading"
              initial={motionEnabled ? { x: '100%' } : false}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: motionEnabled ? 0.22 : 0, ease: 'easeOut' }}
              className="relative z-10 flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-line bg-[var(--glass-strong)] p-5 sm:p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="eyebrow">Overview</p>
                  <h2
                    id="summary-heading"
                    className="section-heading mt-1 font-display text-[21px] font-semibold leading-tight text-ink"
                  >
                    Progress Summary
                  </h2>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-ink-mute">
                    Every scored session, across {num(students.length)} learner
                    {students.length === 1 ? '' : 's'} and {num(schools.length)} group
                    {schools.length === 1 ? '' : 's'}.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSummaryOpen(false)}
                  aria-label="Close Progress Summary"
                  className="btn btn-ghost h-9 w-9 shrink-0 rounded-full px-0 py-0"
                >
                  <X size={17} aria-hidden="true" />
                </button>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl border border-line bg-input px-3.5 py-3">
                  <p className="detail-label">Overall readiness</p>
                  <p className="mt-1.5 font-display text-[20px] font-semibold leading-tight text-ink">
                    {overallBand ? (
                      <span className={`band ${BAND_CLASS[overallBand.key]}`}>
                        {overallBand.label}
                      </span>
                    ) : (
                      '—'
                    )}
                  </p>
                  <p className="mt-1.5 text-[11px] text-ink-mute">
                    {overallBand
                      ? `${num(overview.scoredCount)} scored assessment${overview.scoredCount === 1 ? '' : 's'}`
                      : 'No assessed sessions yet'}
                  </p>
                </div>
                <div className="rounded-2xl border border-line bg-input px-3.5 py-3">
                  <p className="detail-label">Attendance</p>
                  <p className="mt-1 font-display text-[24px] font-semibold leading-none tabular-nums text-ink">
                    {summaryAttendance.rate === null ? '—' : `${num(summaryAttendance.rate)}%`}
                  </p>
                  <p className="mt-1.5 text-[11px] text-ink-mute">
                    {num(summaryAttendance.attended)} of {num(summaryAttendance.total)} present or late
                  </p>
                </div>
                <div className="rounded-2xl border border-line bg-input px-3.5 py-3">
                  <p className="detail-label">Sessions logged</p>
                  <p className="mt-1 font-display text-[24px] font-semibold leading-none tabular-nums text-ink">
                    {num(sessions.length)}
                  </p>
                  <p className="mt-1.5 text-[11px] text-ink-mute">
                    {num(overview.recentSessions)} in the last 7 days
                  </p>
                </div>
                <div className="rounded-2xl border border-line bg-input px-3.5 py-3">
                  <p className="detail-label">Needs review</p>
                  <p className="mt-1 font-display text-[24px] font-semibold leading-none tabular-nums text-ink">
                    {num(needsReviewIds.size)}
                  </p>
                  <p className="mt-1.5 text-[11px] text-ink-mute">
                    Latest session had a red light or &lt;{num(65)}%
                  </p>
                </div>
              </div>

              <div className="mt-5">
                <p className="detail-label">Skill status</p>
                {overview.overallAverage === null ? (
                  <p className="mt-2 rounded-2xl border border-dashed border-line px-3.5 py-3 text-[12.5px] leading-relaxed text-ink-mute">
                    Log a scored session to see each skill’s qualitative status.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {summarySkills.map((stat) => {
                      const band = stat.average === null ? null : getScoreBand(stat.average)
                      return (
                        <li
                          key={stat.skill}
                          style={skillStyle(stat.skill)}
                          className="flex items-center justify-between gap-2 rounded-xl border border-line px-3 py-2 text-[12.5px]"
                        >
                          <span className="font-medium text-ink-soft">{stat.skill}</span>
                          {band ? (
                            <span className={`band ${BAND_CLASS[band.key]}`}>{band.label}</span>
                          ) : (
                            <span className="unassessed-label">Unassessed</span>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>

              {summaryLevels.length > 0 ? (
                <div className="mt-5">
                  <p className="detail-label">CEFR level spread</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {summaryLevels.map((item) => (
                      <span key={item.level} className="chip px-2.5 py-1 text-[11.5px]">
                        <span className="font-semibold text-ink">{item.level}</span>
                        <span className="text-ink-mute">· {item.count}</span>
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}

              {reviewStudents.length > 0 ? (
                <div className="mt-5">
                  <p className="detail-label">Learners to check next</p>
                  <ul className="mt-2 space-y-1.5">
                    {reviewStudents.slice(0, 4).map((student) => (
                      <li key={student.id}>
                        <Link
                          to={`/students/${student.id}`}
                          onClick={() => setSummaryOpen(false)}
                          className="flex items-center justify-between gap-2 rounded-2xl border border-line bg-input px-3 py-2 text-[12.5px] transition-colors hover:border-line-strong"
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <AlertTriangle
                              size={13}
                              className="shrink-0 text-[var(--warm)]"
                              aria-hidden="true"
                            />
                            <span className="truncate font-medium text-ink">{student.name}</span>
                          </span>
                          <ChevronRight size={14} className="shrink-0 text-ink-mute" aria-hidden="true" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-line pt-4">
                <Link
                  to="/history"
                  onClick={() => setSummaryOpen(false)}
                  className="btn btn-primary px-3.5 py-2 text-[12.5px]"
                >
                  <ClipboardList size={14} aria-hidden="true" />
                  Browse session history
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setSummaryOpen(false)
                    setReviewOnly(true)
                  }}
                  className="btn btn-soft px-3.5 py-2 text-[12.5px]"
                >
                  <AlertTriangle size={14} aria-hidden="true" />
                  Show Needs Review
                </button>
              </div>
            </motion.aside>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <AddStudentDialog
        open={dialogOpen}
        defaultSchoolId={activeFilter}
        onClose={closeDialog}
        onCreated={(student) => {
          clearAllFilters()
          navigate(`/students/${student.id}`, { state: { created: true } })
        }}
      />
    </PageTransition>
  )
}
