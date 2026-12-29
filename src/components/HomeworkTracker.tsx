import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  CalendarDays,
  Check,
  Edit3,
  NotebookPen,
  Pin,
  Plus,
  RotateCcw,
  Trash2,
  Undo2,
  X,
} from 'lucide-react'
import { SKILLS } from '../types'
import {
  HOMEWORK_STATUSES,
  type HomeworkRecord,
  type HomeworkStatus,
  type Skill,
} from '../types'
import {
  effectiveHomeworkStatus,
  nextHomeworkStatus,
  reportHomework,
} from '../lib/homework'
import { skillStyle } from '../data/skills'
import { MY_COPY } from '../lib/copy/my'
import { addDaysInput, classNames, formatDate, todayInputValue } from '../lib/utils'
import { usePreferences } from '../lib/preferences'
import { nextIsoTimestamp } from '../lib/syncMerge'
import { Field } from './Field'
import { SkillIcon } from './SkillIcon'
import { SwipeRow } from './SwipeRow'

interface HomeworkTrackerProps {
  records?: HomeworkRecord[]
  /** Persist the next full list (or undefined when empty). */
  onSave: (next: HomeworkRecord[] | undefined) => Promise<void>
  compact?: boolean
}

const STATUS_LABEL: Record<HomeworkStatus, string> = {
  assigned: 'Assigned',
  submitted: 'Submitted',
  reviewed: 'Reviewed',
  overdue: 'Overdue',
}

const CYCLE_HINT: Record<HomeworkStatus, string> = {
  assigned: 'Mark submitted',
  submitted: 'Mark reviewed',
  overdue: 'Mark reviewed',
  reviewed: 'Reopen as assigned',
}

function makeId(): string {
  return `hw-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

export function HomeworkTracker({ records, onSave, compact = false }: HomeworkTrackerProps) {
  const { chime, motionEnabled } = usePreferences()
  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [dueDate, setDueDate] = useState(() => addDaysInput(todayInputValue(), 7))
  const [status, setStatus] = useState<HomeworkStatus>('assigned')
  const [scoreOrGrade, setScoreOrGrade] = useState('')
  const [linkedSkill, setLinkedSkill] = useState<'' | Skill>('')
  const [feedbackEn, setFeedbackEn] = useState('')
  const [feedbackMy, setFeedbackMy] = useState('')
  const [pinned, setPinned] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lastDeleted, setLastDeleted] = useState<HomeworkRecord | null>(null)
  const undoTimer = useRef<number | null>(null)

  useEffect(
    () => () => {
      if (undoTimer.current) window.clearTimeout(undoTimer.current)
    },
    [],
  )

  const sorted = useMemo(() => reportHomework(records, todayInputValue(), 100), [records])
  const pendingCount = sorted.filter(
    (record) => effectiveHomeworkStatus(record) !== 'reviewed',
  ).length

  const resetForm = () => {
    setFormOpen(false)
    setEditingId(null)
    setTitle('')
    setDueDate(addDaysInput(todayInputValue(), 7))
    setStatus('assigned')
    setScoreOrGrade('')
    setLinkedSkill('')
    setFeedbackEn('')
    setFeedbackMy('')
    setPinned(false)
    setError(null)
  }

  const openEdit = (record: HomeworkRecord) => {
    setEditingId(record.id)
    setTitle(record.title)
    setDueDate(record.dueDate)
    setStatus(effectiveHomeworkStatus(record))
    setScoreOrGrade(record.scoreOrGrade ?? '')
    setLinkedSkill(record.linkedSkill ?? '')
    setFeedbackEn(record.teacherFeedback?.en ?? '')
    setFeedbackMy(record.teacherFeedback?.my ?? '')
    setPinned(record.pinnedForNextClass === true)
    setFormOpen(true)
    setError(null)
  }

  const persist = async (next: HomeworkRecord[]): Promise<boolean> => {
    setBusy(true)
    setError(null)
    try {
      await onSave(next.length > 0 ? next : undefined)
      return true
    } catch {
      setError('Could not save homework. Check your connection and try again.')
      chime('error')
      return false
    } finally {
      setBusy(false)
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = title.trim()
    if (!trimmed) {
      setError('Add a short homework title.')
      return
    }
    if (!dueDate) {
      setError('Choose a due date.')
      return
    }
    const now = new Date().toISOString()
    const feedback =
      feedbackEn.trim() || feedbackMy.trim()
        ? { en: feedbackEn.trim().slice(0, 800), my: feedbackMy.trim().slice(0, 800) }
        : undefined
    const existing = records ?? []
    const previous = editingId ? existing.find((item) => item.id === editingId) : undefined
    const record: HomeworkRecord = {
      id: editingId ?? makeId(),
      title: trimmed.slice(0, 160),
      dueDate,
      status,
      createdAt: previous?.createdAt ?? now,
      updatedAt: nextIsoTimestamp(now),
      ...(previous?.sourceSessionId ? { sourceSessionId: previous.sourceSessionId } : {}),
      ...(previous?.reviewedInSessionId
        ? { reviewedInSessionId: previous.reviewedInSessionId }
        : {}),
      ...(scoreOrGrade.trim() ? { scoreOrGrade: scoreOrGrade.trim().slice(0, 40) } : {}),
      ...(feedback ? { teacherFeedback: feedback } : {}),
      ...(linkedSkill ? { linkedSkill } : {}),
      ...(pinned ? { pinnedForNextClass: true } : {}),
    }
    const next = editingId
      ? existing.map((item) => (item.id === editingId ? record : item))
      : [...existing, record]
    const ok = await persist(next)
    if (!ok) return
    chime('save')
    resetForm()
  }

  const cycleStatus = async (record: HomeworkRecord) => {
    const current = effectiveHomeworkStatus(record)
    const nextStatus = nextHomeworkStatus(current)
    const next = (records ?? []).map((item) =>
      item.id === record.id
        ? { ...item, status: nextStatus, updatedAt: nextIsoTimestamp() }
        : item,
    )
    const ok = await persist(next)
    if (ok) chime('check')
  }

  const togglePin = async (record: HomeworkRecord) => {
    const next = (records ?? []).map((item) =>
      item.id === record.id
        ? {
            ...item,
            pinnedForNextClass: item.pinnedForNextClass ? undefined : true,
            updatedAt: nextIsoTimestamp(),
          }
        : item,
    )
    const ok = await persist(next)
    if (ok) chime('check')
  }

  const rememberDeleted = (record: HomeworkRecord) => {
    if (undoTimer.current) window.clearTimeout(undoTimer.current)
    setLastDeleted(record)
    undoTimer.current = window.setTimeout(() => setLastDeleted(null), 5000)
  }

  const removeRecord = async (record: HomeworkRecord) => {
    const next = (records ?? []).filter((item) => item.id !== record.id)
    const ok = await persist(next)
    if (!ok) return
    if (editingId === record.id) resetForm()
    rememberDeleted(record)
    chime('toggle')
  }

  const undoDelete = async () => {
    if (!lastDeleted) return
    const restored: HomeworkRecord = { ...lastDeleted, updatedAt: nextIsoTimestamp() }
    const next = [
      ...(records ?? []).filter((item) => item.id !== restored.id),
      restored,
    ]
    if (undoTimer.current) {
      window.clearTimeout(undoTimer.current)
      undoTimer.current = null
    }
    setLastDeleted(null)
    const ok = await persist(next)
    if (ok) {
      setError(null)
      chime('check')
    }
  }

  return (
    <section
      aria-label="Homework tracker"
      className="glass card-pad flex h-full flex-col rounded-[28px]"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="eyebrow">Homework tracker</p>
          <h2 className="section-heading mt-1 font-display text-[22px] font-medium leading-tight text-ink">
            Assignments &amp; feedback
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-mute">
            {records && records.length > 0
              ? `${pendingCount} unresolved · ${records.length} total · tap status to cycle`
              : 'Track homework, due dates and bilingual feedback for this learner.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (formOpen) resetForm()
            else {
              resetForm()
              setFormOpen(true)
            }
          }}
          className="btn btn-soft px-3 py-1.5 text-[12px]"
          aria-expanded={formOpen}
        >
          {formOpen ? <X size={13} aria-hidden="true" /> : <Plus size={13} aria-hidden="true" />}
          {formOpen ? 'Close' : 'Add homework'}
        </button>
      </div>

      <AnimatePresence initial={false}>
        {formOpen ? (
          <motion.form
            key="homework-form"
            initial={motionEnabled ? { opacity: 0, height: 0 } : false}
            animate={{ opacity: 1, height: 'auto' }}
            exit={motionEnabled ? { opacity: 0, height: 0 } : { opacity: 0 }}
            transition={{ duration: motionEnabled ? 0.2 : 0, ease: 'easeOut' }}
            onSubmit={handleSubmit}
            className="mt-3.5 space-y-3 overflow-hidden rounded-2xl border border-line bg-input p-3.5"
            noValidate
          >
          <p className="text-[12px] font-medium text-ink">
            {editingId ? 'Edit homework' : 'New homework'}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Title" htmlFor="homework-title">
              <input
                id="homework-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className="field"
                placeholder="e.g. Write 5 present-perfect questions"
                autoComplete="off"
              />
            </Field>
            <Field label="Due date" htmlFor="homework-due">
              <input
                id="homework-due"
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
                className="field"
              />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Status" htmlFor="homework-status">
              <select
                id="homework-status"
                value={status}
                onChange={(event) => setStatus(event.target.value as HomeworkStatus)}
                className="field"
              >
                {HOMEWORK_STATUSES.map((option) => (
                  <option key={option} value={option}>
                    {STATUS_LABEL[option]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Score / grade" htmlFor="homework-score" hint="Optional">
              <input
                id="homework-score"
                value={scoreOrGrade}
                onChange={(event) => setScoreOrGrade(event.target.value)}
                className="field"
                placeholder="e.g. 8/10 or A-"
                autoComplete="off"
              />
            </Field>
            <Field label="Linked skill" htmlFor="homework-skill" hint="Optional">
              <select
                id="homework-skill"
                value={linkedSkill}
                onChange={(event) => setLinkedSkill(event.target.value as '' | Skill)}
                className="field"
              >
                <option value="">None</option>
                {SKILLS.map((skill) => (
                  <option key={skill} value={skill}>
                    {skill}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Teacher feedback (English)" htmlFor="homework-feedback-en" hint="Optional">
              <textarea
                id="homework-feedback-en"
                value={feedbackEn}
                onChange={(event) => setFeedbackEn(event.target.value)}
                rows={2}
                className="field min-h-[62px] resize-y"
                placeholder="What went well and what to fix next…"
              />
            </Field>
            <Field label="Teacher feedback (မြန်မာ)" htmlFor="homework-feedback-my" hint="Optional">
              <textarea
                id="homework-feedback-my"
                value={feedbackMy}
                onChange={(event) => setFeedbackMy(event.target.value)}
                rows={2}
                lang="my"
                className="field font-myanmar my-safe min-h-[62px] resize-y"
                placeholder="မြန်မာလို အကြံပြုချက်…"
              />
            </Field>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] text-ink-soft">
              <input
                type="checkbox"
                checked={pinned}
                onChange={(event) => setPinned(event.target.checked)}
                className="h-4 w-4 accent-[var(--sage-strong)]"
              />
              <Pin size={12} aria-hidden="true" />
              Pin to next class
            </label>
            <div className="flex items-center gap-2">
              <button type="button" onClick={resetForm} className="btn btn-ghost px-3 py-1.5 text-[12px]">
                Cancel
              </button>
              <button type="submit" disabled={busy} className="btn btn-primary px-3.5 py-1.5 text-[12px]">
                <Check size={13} aria-hidden="true" />
                {editingId ? 'Save changes' : 'Add homework'}
              </button>
            </div>
          </div>
          {error ? (
            <p role="alert" className="text-[11.5px] leading-snug text-danger">
              {error}
            </p>
          ) : null}
          </motion.form>
        ) : error ? (
          <p role="alert" className="mt-2 text-[11.5px] leading-snug text-danger">
            {error}
          </p>
        ) : null}
      </AnimatePresence>

      {sorted.length === 0 ? (
        <div className="mt-4 flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-line px-4 py-8 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-soft text-amber">
            <NotebookPen size={17} aria-hidden="true" />
          </span>
          <p className="mt-2.5 text-[12.5px] font-medium text-ink-soft">No homework tracked yet</p>
          <p className="mt-1 max-w-[240px] text-[11.5px] leading-relaxed text-ink-mute">
            Add an assignment so unreviewed and overdue items carry forward to the next class.
          </p>
        </div>
      ) : (
        <ul className={classNames('mt-3.5 space-y-2', compact && 'mt-2 space-y-1.5')}>
          {sorted.map((record) => {
            const effective = effectiveHomeworkStatus(record)
            const next = nextHomeworkStatus(effective)
            return (
              <motion.li
                key={record.id}
                layout={motionEnabled}
                transition={{ duration: motionEnabled ? 0.2 : 0, ease: 'easeOut' }}
                className="rounded-2xl"
              >
                <SwipeRow
                  disabled={busy}
                  onSwipeRight={() => cycleStatus(record)}
                  onSwipeLeft={() => removeRecord(record)}
                  swipeRightLabel={CYCLE_HINT[effective]}
                  swipeRightLabelMy={MY_COPY.swipe.cycleStatus}
                  swipeRightHint={MY_COPY.swipe.advanceHint}
                  swipeLeftLabel="Delete"
                  swipeLeftLabelMy={MY_COPY.swipe.delete}
                  swipeLeftHint={MY_COPY.swipe.deleteHint}
                  className="rounded-2xl border border-line"
                  foregroundClassName="bg-input px-3 py-2.5"
                >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-[13px] font-medium text-ink">{record.title}</p>
                      <span className="hw-pill" data-status={effective}>
                        {STATUS_LABEL[effective]}
                      </span>
                      {record.pinnedForNextClass ? (
                        <span className="chip gap-1 px-2 py-0.5 text-[10px]">
                          <Pin size={10} aria-hidden="true" />
                          Next class
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-ink-mute">
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays size={11} aria-hidden="true" />
                        Due {formatDate(record.dueDate)}
                      </span>
                      {record.linkedSkill ? (
                        <span
                          className="skill-chip"
                          data-skill={record.linkedSkill}
                          style={skillStyle(record.linkedSkill)}
                        >
                          <SkillIcon skill={record.linkedSkill} size={10} />
                          {record.linkedSkill}
                        </span>
                      ) : null}
                      {record.scoreOrGrade ? (
                        <span className="font-medium text-ink-soft">{record.scoreOrGrade}</span>
                      ) : null}
                    </p>
                    {record.teacherFeedback &&
                    (record.teacherFeedback.en || record.teacherFeedback.my) ? (
                      <div className="mt-1.5 space-y-1 rounded-xl border border-line bg-glass px-2.5 py-1.5 text-[11.5px] leading-snug">
                        {record.teacherFeedback.en ? (
                          <p className="text-ink-soft">
                            <span className="font-semibold text-ink-mute">EN:</span>{' '}
                            {record.teacherFeedback.en}
                          </p>
                        ) : null}
                        {record.teacherFeedback.my ? (
                          <p lang="my" className="font-myanmar my-safe text-ink-soft">
                            <span className="font-semibold text-ink-mute">မြန်မာ:</span>{' '}
                            {record.teacherFeedback.my}
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void cycleStatus(record)}
                      disabled={busy}
                      title={`${CYCLE_HINT[effective]} (1-tap status cycle)`}
                      className="btn btn-soft px-2.5 py-1 text-[11px]"
                    >
                      <RotateCcw size={11} aria-hidden="true" />
                      {CYCLE_HINT[effective]}
                    </button>
                    <button
                      type="button"
                      onClick={() => void togglePin(record)}
                      disabled={busy}
                      aria-pressed={record.pinnedForNextClass === true}
                      title={record.pinnedForNextClass ? 'Unpin from next class' : 'Pin to next class'}
                      className={classNames(
                        'inline-flex h-7 w-7 items-center justify-center rounded-full border transition-colors',
                        record.pinnedForNextClass
                          ? 'border-amber/50 bg-amber-soft text-amber'
                          : 'border-line bg-glass text-ink-mute hover:text-ink',
                      )}
                      aria-label={`${record.pinnedForNextClass ? 'Unpin' : 'Pin'} ${record.title} for next class`}
                    >
                      <Pin size={12} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(record)}
                      title="Edit homework"
                      aria-label={`Edit ${record.title}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-line bg-glass text-ink-mute transition-colors hover:text-ink"
                    >
                      <Edit3 size={12} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeRecord(record)}
                      disabled={busy}
                      title="Delete homework"
                      aria-label={`Delete ${record.title}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-line bg-glass text-ink-mute transition-colors hover:border-danger/50 hover:text-danger"
                    >
                      <Trash2 size={12} aria-hidden="true" />
                    </button>
                  </div>
                </div>
                {next === 'reviewed' && effective === 'overdue' ? (
                  <p className="mt-1 text-[10.5px] text-danger">Past due — review or mark submitted.</p>
                ) : null}
                </SwipeRow>
              </motion.li>
            )
          })}
        </ul>
      )}

      {sorted.length > 0 ? (
        <p className="mt-3 text-[11px] leading-relaxed text-ink-mute">
          Touch: swipe right to cycle status, swipe left to delete with undo ·{' '}
          <span lang="my" className="font-myanmar my-safe">
            {MY_COPY.swipe.hint}
          </span>
        </p>
      ) : null}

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
              <p className="text-[13px] font-medium text-ink">Homework deleted</p>
              <p className="truncate text-[11.5px] text-ink-mute">
                {lastDeleted.title} ·{' '}
                <span lang="my" className="font-myanmar my-safe">
                  {MY_COPY.swipe.homeworkDeleted}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => void undoDelete()}
              disabled={busy}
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
                if (undoTimer.current) {
                  window.clearTimeout(undoTimer.current)
                  undoTimer.current = null
                }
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
    </section>
  )
}
