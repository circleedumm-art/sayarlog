import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  NotebookPen,
  School as SchoolIcon,
  Users,
} from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { PageLoader } from '../components/PageLoader'
import { PageTransition } from '../components/PageTransition'
import { BAND_CLASS, getScoreBand } from '../data/cefr'
import { sortSessionsDesc, skillsForSession } from '../lib/progress'
import { classesForDate, weekdayLabel, type ClassEntry } from '../lib/schedule'
import { useData } from '../lib/store'
import { classNames, formatDate, toDateInput } from '../lib/utils'
import type { Student } from '../types'

const WEEKDAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

function isoFor(year: number, month: number, day: number): string {
  return toDateInput(new Date(year, month, day))
}

interface CalendarCell {
  iso: string
  day: number
  inMonth: boolean
}

export function CalendarPage() {
  const { students, schools, sessions, status } = useData()
  const todayIso = toDateInput(new Date())
  const [month, setMonth] = useState(() => startOfMonth(new Date()))
  const [selectedDate, setSelectedDate] = useState(todayIso)

  const year = month.getFullYear()
  const monthIndex = month.getMonth()

  const studentById = useMemo(
    () => new Map(students.map((student) => [student.id, student])),
    [students],
  )
  const schoolById = useMemo(
    () => new Map(schools.map((school) => [school.id, school])),
    [schools],
  )

  // Precompute schedule + logged sessions for every visible day.
  const dayData = useMemo(() => {
    const map = new Map<
      string,
      { classes: ClassEntry[]; logged: typeof sessions }
    >()
    const firstWeekday = new Date(year, monthIndex, 1).getDay()
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()
    const totalCells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7
    for (let index = 0; index < totalCells; index += 1) {
      const date = new Date(year, monthIndex, index - firstWeekday + 1)
      const iso = toDateInput(date)
      map.set(iso, {
        classes: classesForDate(iso, schools, students, sessions),
        logged: sessions.filter((session) => session.date === iso),
      })
    }
    return map
  }, [year, monthIndex, schools, students, sessions])

  const cells = useMemo<CalendarCell[]>(() => {
    const firstWeekday = new Date(year, monthIndex, 1).getDay()
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()
    const totalCells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7
    const result: CalendarCell[] = []
    for (let index = 0; index < totalCells; index += 1) {
      const date = new Date(year, monthIndex, index - firstWeekday + 1)
      result.push({
        iso: toDateInput(date),
        day: date.getDate(),
        inMonth: date.getMonth() === monthIndex,
      })
    }
    return result
  }, [year, monthIndex])

  const monthSummary = useMemo(() => {
    let scheduledDays = 0
    let loggedDays = 0
    let scheduledClasses = 0
    let loggedSessions = 0
    cells.forEach((cell) => {
      if (!cell.inMonth) return
      const data = dayData.get(cell.iso)
      if (!data) return
      if (data.classes.length > 0) scheduledDays += 1
      if (data.logged.length > 0) loggedDays += 1
      scheduledClasses += data.classes.length
      loggedSessions += data.logged.length
    })
    return { scheduledDays, loggedDays, scheduledClasses, loggedSessions }
  }, [cells, dayData])

  const selectedData = dayData.get(selectedDate) ?? { classes: [], logged: [] }
  const selectedDayNumber = Number(selectedDate.split('-')[2] ?? '')
  const selectedWeekday = new Date(
    Number(selectedDate.split('-')[0]),
    Number(selectedDate.split('-')[1]) - 1,
    Number(selectedDate.split('-')[2]),
  ).getDay()

  const shiftMonth = (offset: number) => {
    const next = new Date(year, monthIndex + offset, 1)
    setMonth(next)
    if (
      next.getFullYear() === new Date().getFullYear() &&
      next.getMonth() === new Date().getMonth()
    ) {
      setSelectedDate(todayIso)
    } else {
      setSelectedDate(isoFor(next.getFullYear(), next.getMonth(), 1))
    }
  }

  const loggedSelected = useMemo(
    () => sortSessionsDesc(sessions.filter((session) => session.date === selectedDate)),
    [sessions, selectedDate],
  )

  if (status === 'loading') {
    return <PageLoader label="Loading calendar…" />
  }

  const monthLabel = month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })

  const classTitle = (entry: ClassEntry) =>
    entry.kind === 'school'
      ? `${entry.school?.name ?? 'Class'} session`
      : `${entry.student?.name ?? 'Student'} session`

  const classPeople = (entry: ClassEntry) =>
    entry.kind === 'student'
      ? entry.student?.name ?? ''
      : entry.attendees.map((student: Student) => student.name).join(', ')

  const schoolNameFor = (entry: ClassEntry): string =>
    entry.school?.name ??
    (entry.student ? schoolById.get(entry.student.schoolId)?.name ?? '' : '')

  return (
    <PageTransition className="density-stack">
      <PageHeader
        eyebrow={
          <>
            <CalendarDays size={13} aria-hidden="true" />
            Calendar
          </>
        }
        title="Scheduled &amp; logged days"
        subtitle="See which days have classes scheduled from your groups and learners, compare them with what has actually been logged, and open a class register in one tap."
        actions={
          <Link to="/log" className="btn btn-primary">
            <NotebookPen size={15} aria-hidden="true" />
            Log session
          </Link>
        }
      />

      <section className="density-grid grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        {/* Month grid */}
        <div className="glass card-pad rounded-[28px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="btn btn-ghost h-9 w-9 rounded-full px-0 py-0"
              >
                <ChevronLeft size={17} aria-hidden="true" />
              </button>
              <h2 className="min-w-[160px] text-center font-display text-[21px] font-semibold leading-tight text-ink">
                {monthLabel}
              </h2>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="btn btn-ghost h-9 w-9 rounded-full px-0 py-0"
              >
                <ChevronRight size={17} aria-hidden="true" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                const now = new Date()
                setMonth(startOfMonth(now))
                setSelectedDate(todayIso)
              }}
              className="btn btn-soft px-3 py-1.5 text-[12px]"
            >
              Today
            </button>
          </div>

          <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-mute">
            {WEEKDAY_HEADERS.map((label) => (
              <span key={label} className="py-1">
                {label}
              </span>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1" role="grid" aria-label="Month calendar">
            {cells.map((cell) => {
              const data = dayData.get(cell.iso)
              const scheduled = data?.classes.length ?? 0
              const logged = data?.logged.length ?? 0
              const selected = cell.iso === selectedDate
              const isToday = cell.iso === todayIso
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDate(cell.iso)}
                  aria-pressed={selected}
                  aria-label={`${formatDate(cell.iso)} — ${scheduled} scheduled class${scheduled === 1 ? '' : 'es'}, ${logged} logged entr${logged === 1 ? 'y' : 'ies'}`}
                  className={classNames(
                    'flex min-h-[66px] flex-col items-stretch gap-1 rounded-2xl border p-1.5 text-left transition-all duration-200 sm:min-h-[78px] sm:p-2',
                    selected
                      ? 'border-sage-strong/60 bg-sage-soft shadow-soft'
                      : 'border-line bg-input hover:border-line-strong',
                    !cell.inMonth && 'opacity-40',
                  )}
                >
                  <span className="flex items-center justify-between gap-1">
                    <span
                      className={classNames(
                        'inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11.5px] font-semibold tabular-nums',
                        isToday
                          ? 'bg-sage-strong text-on-sage'
                          : selected
                            ? 'text-sage-strong'
                            : 'text-ink-soft',
                      )}
                    >
                      {cell.day}
                    </span>
                    {scheduled > 0 ? (
                      <span
                        className="inline-flex items-center gap-0.5 rounded-full bg-[color-mix(in_srgb,var(--sage)_20%,transparent)] px-1 text-[9.5px] font-semibold text-sage-strong"
                        title={`${scheduled} scheduled class${scheduled === 1 ? '' : 'es'}`}
                      >
                        <CalendarDays size={9} aria-hidden="true" />
                        {scheduled}
                      </span>
                    ) : null}
                  </span>
                  <span className="mt-auto flex flex-wrap items-center gap-1">
                    {scheduled > 0 ? (
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-[var(--sage)]"
                        title="Scheduled"
                        aria-hidden="true"
                      />
                    ) : null}
                    {logged > 0 ? (
                      <span
                        className="inline-flex items-center gap-0.5 rounded-full bg-[color-mix(in_srgb,var(--warm)_16%,transparent)] px-1 text-[9.5px] font-semibold text-[var(--warm)]"
                        title={`${logged} logged entr${logged === 1 ? 'y' : 'ies'}`}
                      >
                        <CheckCircle2 size={9} aria-hidden="true" />
                        {logged}
                      </span>
                    ) : null}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line pt-3.5 text-[11.5px] text-ink-mute">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[var(--sage)]" aria-hidden="true" />
              Scheduled day
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 size={12} className="text-[var(--warm)]" aria-hidden="true" />
              Logged day
            </span>
            <span className="ml-auto">
              {monthSummary.scheduledDays} scheduled days ({monthSummary.scheduledClasses} classes) ·{' '}
              {monthSummary.loggedDays} logged days ({monthSummary.loggedSessions} entries)
            </span>
          </div>
        </div>

        {/* Selected day detail */}
        <div className="glass card-pad flex flex-col rounded-[28px]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="eyebrow">Selected day</p>
              <h2 className="section-heading mt-1 font-display text-[21px] font-semibold leading-tight text-ink">
                {weekdayLabel(selectedWeekday)} {selectedDayNumber}
              </h2>
              <p className="mt-0.5 text-[12px] text-ink-mute">{formatDate(selectedDate)}</p>
            </div>
            <span className="chip px-2.5 py-1 text-[11px]">
              {selectedData.classes.length} scheduled · {loggedSelected.length} logged
            </span>
          </div>

          <div className="mt-4 space-y-3">
            <div>
              <p className="detail-label">Scheduled classes</p>
              {selectedData.classes.length === 0 ? (
                <p className="mt-2 rounded-2xl border border-dashed border-line px-3.5 py-3 text-[12.5px] leading-relaxed text-ink-mute">
                  No group or learner schedules fall on this day. Add a schedule in Settings →
                  Groups or on a learner to see classes here.
                </p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {selectedData.classes.map((entry) => {
                    const title = classTitle(entry)
                    const schoolName = schoolNameFor(entry)
                    return (
                      <li
                        key={entry.id}
                        className="rounded-2xl border border-line bg-input px-3.5 py-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                              {entry.kind === 'school' ? (
                                <SchoolIcon size={13} className="text-sage-strong" aria-hidden="true" />
                              ) : (
                                <Users size={13} className="text-sage-strong" aria-hidden="true" />
                              )}
                              <span className="truncate">{title}</span>
                            </p>
                            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-ink-mute">
                              <span className="inline-flex items-center gap-1">
                                <Clock size={11} aria-hidden="true" />
                                {entry.timeLabel ?? 'Time not set'}
                              </span>
                              {entry.timezone ? (
                                <span className="chip px-1.5 py-0.5 text-[10px]">
                                  {entry.timezone}
                                </span>
                              ) : null}
                              {schoolName ? <span>{schoolName}</span> : null}
                            </p>
                            <p className="mt-1 line-clamp-2 text-[11.5px] leading-snug text-ink-soft">
                              {classPeople(entry)}
                            </p>
                          </div>
                          <span
                            className={classNames(
                              'chip shrink-0 px-2 py-0.5 text-[10.5px]',
                              entry.logged
                                ? 'border-sage-strong/40 text-sage-strong'
                                : 'border-dashed',
                            )}
                          >
                            {entry.logged
                              ? 'Logged'
                              : `${entry.loggedCount}/${entry.total} logged`}
                          </span>
                        </div>
                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          <Link
                            to={entry.logHref}
                            className="btn btn-primary px-3 py-1.5 text-[12px]"
                          >
                            <NotebookPen size={12} aria-hidden="true" />
                            Log session (90m)
                          </Link>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>

            <div>
              <p className="detail-label">Logged this day</p>
              {loggedSelected.length === 0 ? (
                <p className="mt-2 rounded-2xl border border-dashed border-line px-3.5 py-3 text-[12.5px] leading-relaxed text-ink-mute">
                  Nothing logged on this day yet.
                </p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {loggedSelected.map((session) => {
                    const student = studentById.get(session.studentId)
                    const school = schoolById.get(session.schoolId || student?.schoolId || '')
                    return (
                      <li key={session.id}>
                        <Link
                          to={`/students/${session.studentId}`}
                          className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-input px-3.5 py-2.5 transition-colors hover:border-line-strong"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-[12.5px] font-semibold text-ink">
                              {student?.name ?? 'Unknown student'}
                            </p>
                            <p className="truncate text-[11px] text-ink-mute">
                              {session.lessonTopic ||
                                skillsForSession(session).join(' + ') ||
                                'Session'}
                              {school ? ` · ${school.name}` : ''}
                            </p>
                          </div>
                          {session.attendanceOnly ? (
                            <span className="shrink-0 text-[11.5px] font-semibold text-sage-strong">
                              Attendance
                            </span>
                          ) : (
                            <span
                              className={`band shrink-0 ${BAND_CLASS[getScoreBand(session.overallPercentage).key]}`}
                            >
                              {getScoreBand(session.overallPercentage).label}
                            </span>
                          )}
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      </section>

    </PageTransition>
  )
}
