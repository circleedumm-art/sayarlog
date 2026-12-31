import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  CalendarDays,
  FilterX,
  History as HistoryIcon,
  NotebookPen,
  Undo2,
  Users,
  X,
} from 'lucide-react'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'
import { PageLoader } from '../components/PageLoader'
import { PageTransition } from '../components/PageTransition'
import { SessionHistoryRow } from '../components/SessionHistoryRow'
import { SKILLS, type SessionLog, type Skill } from '../types'
import { sortSessionsDesc, skillsForSession } from '../lib/progress'
import { formatNumber } from '../lib/myanmarDigits'
import { usePreferences } from '../lib/preferences'
import { useData } from '../lib/store'
import { classNames } from '../lib/utils'

type SkillFilter = 'All' | Skill

export function HistoryPage() {
  return (
    <PageTransition className="density-stack">
      <PageHeader
        eyebrow={
          <>
            <HistoryIcon size={13} aria-hidden="true" />
            Session history
          </>
        }
        title="History"
        subtitle="Every logged micro-assessment and class register in one place — filter by student, group, skill or date, and remove entries you no longer need."
        actions={
          <Link to="/log" className="btn btn-primary">
            <NotebookPen size={15} aria-hidden="true" />
            Log session
          </Link>
        }
      />
      <HistoryPanel />
    </PageTransition>
  )
}

export function HistoryPanel() {
  const { students, schools, sessions, status, deleteSession, restoreSession } = useData()
  const { chime, motionEnabled, myanmarNumerals } = usePreferences()
  const num = (value: number | string) => formatNumber(value, myanmarNumerals)

  const [studentFilter, setStudentFilter] = useState('all')
  const [schoolFilter, setSchoolFilter] = useState('all')
  const [skillFilter, setSkillFilter] = useState<SkillFilter>('All')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [lastDeleted, setLastDeleted] = useState<{ session: SessionLog } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const undoTimer = useRef<number | null>(null)

  useEffect(
    () => () => {
      if (undoTimer.current) window.clearTimeout(undoTimer.current)
    },
    [],
  )

  const studentById = useMemo(
    () => new Map(students.map((student) => [student.id, student])),
    [students],
  )
  const schoolById = useMemo(
    () => new Map(schools.map((school) => [school.id, school])),
    [schools],
  )

  const orderedSessions = useMemo(() => sortSessionsDesc(sessions), [sessions])

  const filteredSessions = useMemo(() => {
    return orderedSessions.filter((session) => {
      if (studentFilter !== 'all' && session.studentId !== studentFilter) return false
      if (schoolFilter !== 'all') {
        const student = studentById.get(session.studentId)
        const schoolId = session.schoolId || student?.schoolId || ''
        if (schoolId !== schoolFilter) return false
      }
      if (skillFilter !== 'All' && !skillsForSession(session).includes(skillFilter)) return false
      if (fromDate && session.date < fromDate) return false
      if (toDate && session.date > toDate) return false
      return true
    })
  }, [orderedSessions, studentFilter, schoolFilter, skillFilter, fromDate, toDate, studentById])

  const hasFilters =
    studentFilter !== 'all' ||
    schoolFilter !== 'all' ||
    skillFilter !== 'All' ||
    Boolean(fromDate) ||
    Boolean(toDate)

  const clearFilters = () => {
    setStudentFilter('all')
    setSchoolFilter('all')
    setSkillFilter('All')
    setFromDate('')
    setToDate('')
  }

  const handleDelete = async (session: SessionLog) => {
    setError(null)
    setDeletingId(session.id)
    try {
      const removed = await deleteSession(session.id)
      if (!removed) {
        setError('That entry was already removed.')
        return
      }
      if (undoTimer.current) window.clearTimeout(undoTimer.current)
      undoTimer.current = window.setTimeout(() => setLastDeleted(null), 5000)
      setLastDeleted({ session: removed })
      chime('toggle')
    } catch (err) {
      console.error('SayarLog: could not delete session.', err)
      setError('Could not delete this session entry. Please try again.')
      chime('error')
    } finally {
      setDeletingId(null)
    }
  }

  const handleUndo = async () => {
    if (!lastDeleted) return
    const { session } = lastDeleted
    if (undoTimer.current) {
      window.clearTimeout(undoTimer.current)
      undoTimer.current = null
    }
    setLastDeleted(null)
    try {
      await restoreSession(session)
      chime('check')
    } catch (err) {
      console.error('SayarLog: could not restore session.', err)
      setError('Could not restore that entry. Please try again.')
      chime('error')
    }
  }

  if (status === 'loading') {
    return <PageLoader label="Loading session history…" />
  }

  return (
    <div className="density-stack">
      {/* Filters */}
      <section
        aria-label="History filters"
        className="glass card-pad rounded-[28px]"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="grid w-full flex-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <div className="space-y-1.5">
              <label htmlFor="history-student" className="text-[12px] font-medium text-ink-soft">
                Student
              </label>
              <select
                id="history-student"
                value={studentFilter}
                onChange={(event) => setStudentFilter(event.target.value)}
                className="field py-2 text-[13px]"
              >
                <option value="all">All students</option>
                {students.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="history-school" className="text-[12px] font-medium text-ink-soft">
                Group
              </label>
              <select
                id="history-school"
                value={schoolFilter}
                onChange={(event) => setSchoolFilter(event.target.value)}
                className="field py-2 text-[13px]"
              >
                <option value="all">All groups</option>
                {schools.map((school) => (
                  <option key={school.id} value={school.id}>
                    {school.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="history-skill" className="text-[12px] font-medium text-ink-soft">
                Skill
              </label>
              <select
                id="history-skill"
                value={skillFilter}
                onChange={(event) => setSkillFilter(event.target.value as SkillFilter)}
                className="field py-2 text-[13px]"
              >
                <option value="All">All skills</option>
                {SKILLS.map((skill) => (
                  <option key={skill} value={skill}>
                    {skill}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="history-from" className="text-[12px] font-medium text-ink-soft">
                From date
              </label>
              <input
                id="history-from"
                type="date"
                value={fromDate}
                onChange={(event) => setFromDate(event.target.value)}
                className="field py-2 text-[13px]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="history-to" className="text-[12px] font-medium text-ink-soft">
                To date
              </label>
              <input
                id="history-to"
                type="date"
                value={toDate}
                onChange={(event) => setToDate(event.target.value)}
                className="field py-2 text-[13px]"
              />
            </div>
          </div>
        </div>

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-[12px] text-ink-mute">
          <span aria-live="polite">
            Showing <span className="font-semibold text-ink">{num(filteredSessions.length)}</span> of{' '}
            {num(sessions.length)} entr{sessions.length === 1 ? 'y' : 'ies'}
            {hasFilters ? ' with active filters' : ''}
          </span>
          {hasFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 rounded-full bg-sage-soft px-2.5 py-1 text-[11.5px] font-medium text-sage-strong transition-colors hover:bg-sage-strong hover:text-on-sage"
            >
              <FilterX size={12} aria-hidden="true" />
              Clear filters
            </button>
          ) : null}
        </div>
      </section>

      {error ? (
        <p
          role="alert"
          className="glass flex items-start gap-2 rounded-2xl px-4 py-3 text-[12.5px] text-danger"
        >
          {error}
        </p>
      ) : null}

      {sessions.length === 0 ? (
        <EmptyState
          icon={HistoryIcon}
          title="No sessions logged yet"
          description="Once you log a micro-assessment or a class register, it will appear here with full filters and safe delete."
          action={
            <Link to="/log" className="btn btn-primary">
              <NotebookPen size={15} aria-hidden="true" />
              Log first session
            </Link>
          }
        />
      ) : filteredSessions.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No entries match these filters"
          description="Try a different student, group, skill or date range — or clear the filters to see every session again."
          action={
            <button type="button" onClick={clearFilters} className="btn btn-soft">
              <FilterX size={15} aria-hidden="true" />
              Clear filters
            </button>
          }
        />
      ) : (
        <section aria-label="Session entries" className="glass card-pad rounded-[28px]">
          <ul className="space-y-2.5">
            {filteredSessions.map((session) => {
              const student = studentById.get(session.studentId)
              const school = schoolById.get(session.schoolId || student?.schoolId || '')
              return (
                <SessionHistoryRow
                  key={session.id}
                  session={session}
                  onDelete={handleDelete}
                  deleting={deletingId === session.id}
                  meta={[student?.name ?? 'Unknown student', school?.name].filter(Boolean).join(' · ')}
                />
              )
            })}
          </ul>
          <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-line pt-3.5 text-[11.5px] text-ink-mute">
            <CalendarDays size={12} aria-hidden="true" />
            Deleted entries are removed from local storage and Firestore. Use Undo within 5
            seconds to restore one.
          </p>
        </section>
      )}

      {/* Undo toast */}
      <AnimatePresence>
        {lastDeleted ? (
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
              <p className="text-[13px] font-medium text-ink">Session entry deleted</p>
              <p className="text-[11.5px] text-ink-mute">
                {studentById.get(lastDeleted.session.studentId)?.name ?? 'Student'} ·{' '}
                {lastDeleted.session.lessonTopic || lastDeleted.session.skill}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleUndo()}
              className={classNames('btn btn-primary px-3 py-1.5 text-[12px]')}
            >
              <Undo2 size={13} aria-hidden="true" />
              Undo
            </button>
            <button
              type="button"
              onClick={() => {
                if (undoTimer.current) window.clearTimeout(undoTimer.current)
                setLastDeleted(null)
              }}
              aria-label="Dismiss undo message"
              className="rounded-full p-1 text-ink-mute transition-colors hover:bg-sage-soft hover:text-ink"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
