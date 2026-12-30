import { useMemo, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  Check,
  Edit3,
  GraduationCap,
  LoaderCircle,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react'
import {
  BAND_CLASS,
  CEFR_LEVELS,
  getScoreBand,
  LEVEL_LABELS,
  SKILLS,
} from '../data/cefr'
import {
  compareExamToTarget,
  examPercentage,
  examTrendPoints,
  examsMatchingRelation,
  summarizeExams,
  type ExamTargetRelation,
} from '../lib/exams'
import type { CEFRLevel, ExamRecord } from '../types'
import type { ExamCadenceStatus } from '../lib/examCadence'
import { FEATURE_COPY } from '../lib/i18n'
import { MY_COPY } from '../lib/copy/my'
import { classNames, formatDate, formatShortDate, todayInputValue } from '../lib/utils'
import { usePreferences } from '../lib/preferences'
import { CefrLevelSelect } from './CefrLevelSelect'
import { Field } from './Field'

interface ExamTrackerProps {
  exams?: ExamRecord[]
  targetLevel: CEFRLevel
  onSave: (next: ExamRecord[] | undefined) => Promise<void>
  /** Sessions-since-last-exam cadence for this learner. */
  cadence?: ExamCadenceStatus
  /** Reset the milestone date to today without deleting exam history. */
  onResetMilestone?: () => Promise<void>
}

type RelationFilter = 'all' | ExamTargetRelation

const RELATION_LABEL: Record<ExamTargetRelation, string> = {
  below: 'Below target',
  at: 'At target',
  above: 'Above target',
}

function relationFor(exam: ExamRecord, targetLevel: CEFRLevel): ExamTargetRelation {
  return compareExamToTarget(exam, targetLevel)
}

function makeId(): string {
  return `exam-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

export function ExamTracker({
  exams,
  targetLevel,
  onSave,
  cadence,
  onResetMilestone,
}: ExamTrackerProps) {
  const { chime, motionEnabled } = usePreferences()
  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [date, setDate] = useState(todayInputValue())
  const [skillOrScope, setSkillOrScope] = useState('')
  const [score, setScore] = useState('')
  const [maxScore, setMaxScore] = useState('')
  const [percentageInput, setPercentageInput] = useState('')
  const [cefrTag, setCefrTag] = useState<CEFRLevel>(targetLevel)
  const [feedback, setFeedback] = useState('')
  const [errorNotes, setErrorNotes] = useState('')
  const [filter, setFilter] = useState<RelationFilter>('all')
  const [busy, setBusy] = useState(false)
  const [milestoneBusy, setMilestoneBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cadenceError, setCadenceError] = useState<string | null>(null)

  const summary = useMemo(() => summarizeExams(exams, targetLevel), [exams, targetLevel])
  const trend = useMemo(() => examTrendPoints(exams), [exams])
  const visible = useMemo(
    () => examsMatchingRelation(exams, targetLevel, filter),
    [exams, targetLevel, filter],
  )
  const relationCounts = useMemo(() => {
    const counts: Record<RelationFilter, number> = { all: exams?.length ?? 0, below: 0, at: 0, above: 0 }
    ;(exams ?? []).forEach((exam) => {
      counts[relationFor(exam, targetLevel)] += 1
    })
    return counts
  }, [exams, targetLevel])

  const resetForm = () => {
    setFormOpen(false)
    setEditingId(null)
    setName('')
    setDate(todayInputValue())
    setSkillOrScope('')
    setScore('')
    setMaxScore('')
    setPercentageInput('')
    setCefrTag(targetLevel)
    setFeedback('')
    setErrorNotes('')
    setError(null)
  }

  const openEdit = (exam: ExamRecord) => {
    setEditingId(exam.id)
    setName(exam.name)
    setDate(exam.date)
    setSkillOrScope(exam.skillOrScope)
    setScore(exam.score !== undefined ? String(exam.score) : '')
    setMaxScore(exam.maxScore !== undefined ? String(exam.maxScore) : '')
    setPercentageInput(String(examPercentage(exam)))
    setCefrTag(exam.cefrTag)
    setFeedback(exam.feedback ?? '')
    setErrorNotes(exam.errorNotes ?? '')
    setFormOpen(true)
    setError(null)
  }

  const persist = async (next: ExamRecord[]) => {
    setBusy(true)
    setError(null)
    try {
      await onSave(next.length > 0 ? next : undefined)
    } catch {
      setError('Could not save the exam score. Check your connection and try again.')
      chime('error')
    } finally {
      setBusy(false)
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmedName = name.trim()
    if (!trimmedName) {
      setError('Add an exam or quiz name.')
      return
    }
    if (!date) {
      setError('Choose the exam date.')
      return
    }
    const scoreNum = score.trim() === '' ? undefined : Number(score)
    const maxNum = maxScore.trim() === '' ? undefined : Number(maxScore)
    const pctRaw = percentageInput.trim() === '' ? undefined : Number(percentageInput)
    if (scoreNum !== undefined && (!Number.isFinite(scoreNum) || scoreNum < 0)) {
      setError('Score must be a positive number.')
      return
    }
    if (maxNum !== undefined && (!Number.isFinite(maxNum) || maxNum <= 0)) {
      setError('Max score must be greater than zero.')
      return
    }
    if (pctRaw !== undefined && (!Number.isFinite(pctRaw) || pctRaw < 0 || pctRaw > 100)) {
      setError('Percentage must be between 0 and 100.')
      return
    }
    const percentage =
      pctRaw !== undefined
        ? Math.round(pctRaw)
        : scoreNum !== undefined && maxNum !== undefined && maxNum > 0
          ? Math.round((scoreNum / maxNum) * 100)
          : scoreNum !== undefined
            ? Math.round(scoreNum)
            : NaN
    if (!Number.isFinite(percentage)) {
      setError('Enter a score with maximum points, or a percentage.')
      return
    }
    const now = new Date().toISOString()
    const existing = exams ?? []
    const previousRecord = existing.find((item) => item.id === editingId)
    const record: ExamRecord = {
      id: editingId ?? makeId(),
      name: trimmedName.slice(0, 160),
      date,
      skillOrScope: skillOrScope.trim().slice(0, 80) || 'General',
      percentage: Math.max(0, Math.min(100, percentage)),
      cefrTag,
      createdAt: previousRecord?.createdAt ?? now,
      updatedAt: now,
      ...(scoreNum !== undefined ? { score: scoreNum } : {}),
      ...(maxNum !== undefined ? { maxScore: maxNum } : {}),
      ...(feedback.trim() ? { feedback: feedback.trim().slice(0, 800) } : {}),
      ...(errorNotes.trim() ? { errorNotes: errorNotes.trim().slice(0, 800) } : {}),
      ...(previousRecord?.source ? { source: previousRecord.source } : {}),
      ...(previousRecord?.sourceSubmissionKey
        ? { sourceSubmissionKey: previousRecord.sourceSubmissionKey }
        : {}),
      ...(previousRecord?.skillBreakdown
        ? { skillBreakdown: previousRecord.skillBreakdown }
        : {}),
    }
    const next = editingId
      ? existing.map((item) => (item.id === editingId ? record : item))
      : [...existing, record]
    await persist(next)
    chime('save')
    resetForm()
  }

  const removeExam = async (exam: ExamRecord) => {
    const next = (exams ?? []).filter((item) => item.id !== exam.id)
    await persist(next)
    if (editingId === exam.id) resetForm()
    chime('toggle')
  }

  const resetMilestone = async () => {
    if (!onResetMilestone || milestoneBusy) return
    setMilestoneBusy(true)
    setCadenceError(null)
    try {
      await onResetMilestone()
      chime('check')
    } catch {
      setCadenceError('Could not reset the exam milestone. Check your connection and try again.')
      chime('error')
    } finally {
      setMilestoneBusy(false)
    }
  }

  const latestRelation = summary?.latest ? relationFor(summary.latest, targetLevel) : null

  return (
    <section
      aria-label="Exam and quiz tracker"
      className="glass card-pad flex h-full flex-col rounded-[28px]"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="eyebrow">Exam tracker</p>
          <h2 className="section-heading mt-1 font-display text-[22px] font-medium leading-tight text-ink">
            Quizzes &amp; mock scores
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-mute">
            Compare quiz scores with the CEFR target ({targetLevel}) and watch the trend.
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
          {formOpen ? 'Close' : 'Add exam'}
        </button>
      </div>

      {cadence ? (
        <div className="mt-3.5 rounded-2xl border border-line bg-input p-3.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="eyebrow flex items-center gap-1.5">
                <CalendarClock size={12} aria-hidden="true" />
                {FEATURE_COPY.en.exam.title}
              </p>
              <p className="mt-1 text-[12.5px] font-medium text-ink">
                {FEATURE_COPY.en.exam.sessionsSince(cadence.sessionsSince)}
                <span className="ml-1.5 font-normal text-ink-mute">
                  · {cadence.interval} {FEATURE_COPY.en.exam.intervalUnit}
                </span>
              </p>
              <p className="mt-0.5 text-[11px] text-ink-mute">
                {FEATURE_COPY.en.exam.hint}
                {' · '}
                {cadence.source === 'student'
                  ? FEATURE_COPY.en.exam.studentOverride
                  : cadence.source === 'group'
                    ? FEATURE_COPY.en.exam.groupDefault
                    : `Default ${cadence.interval}`}
              </p>
              <p lang="my" className="font-myanmar my-safe mt-0.5 text-[10.5px] text-ink-mute">
                {MY_COPY.features.exam.hint}
              </p>
            </div>
            <span
              className={classNames(
                'chip px-2 py-0.5 text-[10.5px] font-medium',
                cadence.due
                  ? 'border-danger/40 bg-[color-mix(in_srgb,var(--danger)_12%,transparent)] text-danger'
                  : cadence.upcoming
                    ? 'border-[color-mix(in_srgb,var(--warm)_45%,var(--line))] bg-amber-soft text-[var(--warm)]'
                    : 'border-sage-strong/40 bg-sage-soft text-sage-strong',
              )}
            >
              {cadence.due
                ? FEATURE_COPY.en.exam.due
                : cadence.upcoming
                  ? FEATURE_COPY.en.exam.upcoming(cadence.remaining)
                  : FEATURE_COPY.en.exam.onTrack}
              {cadence.due || cadence.upcoming ? (
                <span lang="my" className="font-myanmar my-safe ml-1 font-normal">
                  {cadence.due
                    ? MY_COPY.features.exam.due
                    : MY_COPY.features.exam.upcoming(cadence.remaining)}
                </span>
              ) : null}
            </span>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                resetForm()
                setFormOpen(true)
              }}
              className="btn btn-primary px-2.5 py-1 text-[11px]"
            >
              <GraduationCap size={12} aria-hidden="true" />
              {FEATURE_COPY.en.exam.recordExam}
            </button>
            {onResetMilestone ? (
              <button
                type="button"
                onClick={() => void resetMilestone()}
                disabled={milestoneBusy}
                title={FEATURE_COPY.en.exam.resetHint}
                className="btn btn-ghost px-2.5 py-1 text-[11px]"
              >
                {milestoneBusy ? (
                  <LoaderCircle size={12} className="animate-spin" aria-hidden="true" />
                ) : (
                  <RotateCcw size={12} aria-hidden="true" />
                )}
                {FEATURE_COPY.en.exam.resetMilestone}
              </button>
            ) : null}
            {cadence.resetDate ? (
              <span className="text-[10.5px] text-ink-mute">
                {FEATURE_COPY.en.exam.sinceLabel}: {formatDate(cadence.resetDate)}
              </span>
            ) : null}
          </div>
          {cadenceError ? (
            <p role="alert" className="mt-2 text-[11px] leading-snug text-danger">
              {cadenceError}
            </p>
          ) : null}
        </div>
      ) : null}

      {summary && summary.latest && latestRelation ? (
        <div className="mt-3.5 rounded-2xl border border-line bg-input p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`band ${BAND_CLASS[getScoreBand(examPercentage(summary.latest)).key]} text-[12px]`}>
                {getScoreBand(examPercentage(summary.latest)).label}
              </span>
              <span className="chip px-2 py-0.5 text-[10.5px]">
                Latest · {summary.latest.name}
              </span>
              <span className="chip px-2 py-0.5 text-[10.5px]">
                <GraduationCap size={11} aria-hidden="true" />
                {summary.latest.cefrTag}
              </span>
              <span
                className={classNames(
                  'chip px-2 py-0.5 text-[10.5px] font-medium',
                  latestRelation === 'above'
                    ? 'border-sage-strong/40 bg-sage-soft text-sage-strong'
                    : latestRelation === 'at'
                      ? 'border-amber/40 bg-amber-soft text-amber'
                      : 'text-danger',
                )}
              >
                {RELATION_LABEL[latestRelation]}
              </span>
            </div>
            {summary.delta !== null ? (
              <span
                className={classNames(
                  'inline-flex items-center gap-1 text-[11.5px] font-medium tabular-nums',
                  summary.delta > 0
                    ? 'text-sage-strong'
                    : summary.delta < 0
                      ? 'text-danger'
                      : 'text-ink-mute',
                )}
              >
                {summary.delta > 0 ? (
                  <ArrowUpRight size={13} aria-hidden="true" />
                ) : summary.delta < 0 ? (
                  <ArrowDownRight size={13} aria-hidden="true" />
                ) : (
                  <Minus size={13} aria-hidden="true" />
                )}
                {summary.delta > 0 ? '+' : ''}
                {summary.delta} pts vs previous
              </span>
            ) : (
              <span className="text-[11px] text-ink-mute">First exam recorded</span>
            )}
          </div>
          <p className="mt-1.5 text-[11px] text-ink-mute">
            {summary.count} exam{summary.count === 1 ? '' : 's'} · {formatDate(summary.latest.date)}
          </p>
          {trend.length > 0 ? (
            <div className="mt-2.5 flex items-end gap-1.5" aria-label="Exam score trend">
              {trend.map((point, index) => (
                <span
                  key={`${point.date}-${index}`}
                  className="flex flex-1 flex-col items-center gap-1"
                  title={`${formatShortDate(point.date)} · ${getScoreBand(point.percentage).label} · ${point.cefrTag}`}
                >
                  <span
                    className={classNames(
                      'w-full max-w-[28px] rounded-t-md transition-[height]',
                      index === trend.length - 1 ? 'bg-sage-strong' : 'bg-sage/45',
                    )}
                    style={{ height: `${Math.max(5, Math.round(point.percentage * 0.36))}px` }}
                  />
                </span>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      <AnimatePresence initial={false}>
        {formOpen ? (
          <motion.form
            key="exam-form"
            initial={motionEnabled ? { opacity: 0, height: 0 } : false}
            animate={{ opacity: 1, height: 'auto' }}
            exit={motionEnabled ? { opacity: 0, height: 0 } : { opacity: 0 }}
            transition={{ duration: motionEnabled ? 0.2 : 0, ease: 'easeOut' }}
            onSubmit={handleSubmit}
            className="mt-3.5 space-y-3 overflow-hidden rounded-2xl border border-line bg-input p-3.5"
            noValidate
          >
          <p className="text-[12px] font-medium text-ink">
            {editingId ? 'Edit exam score' : 'New exam / quiz score'}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Exam / quiz name" htmlFor="exam-name">
              <input
                id="exam-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="field"
                placeholder="e.g. Unit 4 quiz or Speaking mock"
                autoComplete="off"
              />
            </Field>
            <Field label="Date" htmlFor="exam-date">
              <input
                id="exam-date"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className="field"
              />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Skill or scope" htmlFor="exam-scope" hint="Optional">
              <input
                id="exam-scope"
                value={skillOrScope}
                onChange={(event) => setSkillOrScope(event.target.value)}
                list="exam-scope-options"
                className="field"
                placeholder="e.g. Speaking or Unit 3 grammar"
                autoComplete="off"
              />
            </Field>
            <Field label="CEFR level of this exam" htmlFor="exam-cefr">
              <CefrLevelSelect id="exam-cefr" value={cefrTag} onChange={setCefrTag} />
            </Field>
          </div>
          <datalist id="exam-scope-options">
            {SKILLS.map((skill) => (
              <option key={skill} value={skill} />
            ))}
            <option value="General" />
            <option value="Mock exam" />
          </datalist>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Score" htmlFor="exam-score" hint="optional">
              <input
                id="exam-score"
                type="number"
                inputMode="decimal"
                min={0}
                value={score}
                onChange={(event) => setScore(event.target.value)}
                className="field tabular-nums"
                placeholder="e.g. 17"
              />
            </Field>
            <Field label="Out of" htmlFor="exam-max" hint="optional">
              <input
                id="exam-max"
                type="number"
                inputMode="decimal"
                min={1}
                value={maxScore}
                onChange={(event) => setMaxScore(event.target.value)}
                className="field tabular-nums"
                placeholder="e.g. 20"
              />
            </Field>
            <Field label="or Percentage %" htmlFor="exam-pct" hint="optional">
              <input
                id="exam-pct"
                type="number"
                inputMode="decimal"
                min={0}
                max={100}
                value={percentageInput}
                onChange={(event) => setPercentageInput(event.target.value)}
                className="field tabular-nums"
                placeholder="e.g. 85"
              />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Feedback / comment" htmlFor="exam-feedback" hint="Optional">
              <textarea
                id="exam-feedback"
                value={feedback}
                onChange={(event) => setFeedback(event.target.value)}
                rows={2}
                className="field min-h-[62px] resize-y"
                placeholder="Strengths shown in this exam…"
              />
            </Field>
            <Field label="Error notes" htmlFor="exam-errors" hint="Optional">
              <textarea
                id="exam-errors"
                value={errorNotes}
                onChange={(event) => setErrorNotes(event.target.value)}
                rows={2}
                className="field min-h-[62px] resize-y"
                placeholder="Recurring slips to revisit…"
              />
            </Field>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button type="button" onClick={resetForm} className="btn btn-ghost px-3 py-1.5 text-[12px]">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="btn btn-primary px-3.5 py-1.5 text-[12px]">
              <Check size={13} aria-hidden="true" />
              {editingId ? 'Save changes' : 'Add exam score'}
            </button>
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

      {exams && exams.length > 0 ? (
        <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
          {(['all', 'below', 'at', 'above'] as RelationFilter[]).map((option) => {
            const active = filter === option
            return (
              <button
                key={option}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(option)}
                className={classNames(
                  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors',
                  active
                    ? 'border-transparent bg-sage-strong text-on-sage'
                    : 'border-line bg-input text-ink-soft hover:border-line-strong hover:text-ink',
                )}
              >
                {option === 'all' ? 'All levels' : RELATION_LABEL[option]}
                <span className="tabular-nums opacity-75">{relationCounts[option]}</span>
              </button>
            )
          })}
        </div>
      ) : null}

      {!exams || exams.length === 0 ? (
        <div className="mt-4 flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-line px-4 py-7 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--indigo-soft)] text-[var(--indigo)]">
            <GraduationCap size={17} aria-hidden="true" />
          </span>
          <p className="mt-2.5 text-[12.5px] font-medium text-ink-soft">
            No exam scores yet
          </p>
          <p className="mt-1 max-w-[240px] text-[11.5px] leading-relaxed text-ink-mute">
            Add a quiz or mock exam to compare scores against {targetLevel} and track the trend.
          </p>
        </div>
      ) : visible.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed border-line px-4 py-5 text-center text-[12px] text-ink-mute">
          No exams match this CEFR comparison. Try “All levels”.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {visible.map((exam) => {
            const relation = relationFor(exam, targetLevel)
            const pct = examPercentage(exam)
            return (
              <li key={exam.id} className="rounded-2xl border border-line bg-input px-3 py-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-[13px] font-medium text-ink">{exam.name}</p>
                      <span className="chip px-2 py-0.5 text-[10px]">{exam.cefrTag}</span>
                      {exam.source?.startsWith('sayarcheck:') ? (
                        <span
                          title={exam.source}
                          className="chip px-2 py-0.5 text-[10px] font-medium"
                        >
                          SayarCheck
                        </span>
                      ) : null}
                      <span
                        className={classNames(
                          'chip px-2 py-0.5 text-[10px] font-medium',
                          relation === 'above'
                            ? 'border-sage-strong/40 bg-sage-soft text-sage-strong'
                            : relation === 'at'
                              ? 'border-amber/40 bg-amber-soft text-amber'
                              : 'text-danger',
                        )}
                      >
                        {RELATION_LABEL[relation]}
                      </span>
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-ink-mute">
                      <span>{formatDate(exam.date)}</span>
                      <span>· {exam.skillOrScope}</span>
                      <span className="font-medium text-ink-soft tabular-nums">
                        ·{' '}
                        {exam.score !== undefined && exam.maxScore !== undefined
                          ? `${exam.score}/${exam.maxScore} = ${pct}%`
                          : `${pct}%`}
                      </span>
                    </p>
                    {exam.feedback ? (
                      <p className="mt-1 text-[11.5px] leading-snug text-ink-soft">
                        <span className="font-semibold text-ink-mute">Feedback:</span>{' '}
                        {exam.feedback}
                      </p>
                    ) : null}
                    {exam.errorNotes ? (
                      <p className="mt-0.5 text-[11.5px] leading-snug text-ink-mute">
                        <span className="font-semibold">Errors:</span> {exam.errorNotes}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <span className={`band ${BAND_CLASS[getScoreBand(pct).key]}`}>
                      {getScoreBand(pct).label}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEdit(exam)}
                      title="Edit exam score"
                      aria-label={`Edit ${exam.name}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-line bg-glass text-ink-mute transition-colors hover:text-ink"
                    >
                      <Edit3 size={12} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeExam(exam)}
                      disabled={busy}
                      title="Delete exam score"
                      aria-label={`Delete ${exam.name}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-line bg-glass text-ink-mute transition-colors hover:border-danger/50 hover:text-danger"
                    >
                      <Trash2 size={12} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      <p className="mt-auto pt-3.5 text-[10.5px] leading-relaxed text-ink-mute">
        Comparison uses CEFR levels ({CEFR_LEVELS.length}-step scale) against {LEVEL_LABELS[targetLevel]}.
      </p>
    </section>
  )
}
