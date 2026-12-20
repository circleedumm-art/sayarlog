import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { LoaderCircle, Settings, UserPlus, X } from 'lucide-react'
import {
  CEFR_LEVELS,
  LEVEL_INFO,
  LEVEL_LABELS,
  SKILLS,
  nextLevel,
} from '../data/cefr'
import { CEFR_SUB_LEVELS } from '../types'
import { CLASS_SOURCES, DEFAULT_FOCUS_SKILLS, sourceHint } from '../data/sources'
import { skillStyle } from '../data/skills'
import { usePreferences } from '../lib/preferences'
import { useData } from '../lib/store'
import { todayInputValue } from '../lib/utils'
import type { CEFRLevel, CEFRSubLevel, ClassSource, Skill, Student } from '../types'
import { Field } from './Field'
import { SkillIcon } from './SkillIcon'

interface AddStudentDialogProps {
  open: boolean
  /** School selected in the dashboard filter, if any — used as the default */
  defaultSchoolId?: string | null
  onClose: () => void
  onCreated: (student: Student) => void
}

export function AddStudentDialog({
  open,
  defaultSchoolId,
  onClose,
  onCreated,
}: AddStudentDialogProps) {
  const { schools, addStudent } = useData()
  const { chime } = usePreferences()
  const schoolsRef = useRef(schools)
  const defaultSchoolRef = useRef(defaultSchoolId)

  // Keep the latest props in refs so the open-reset effect below can read them
  // without re-running (and wiping the form) whenever background data updates.
  useEffect(() => {
    schoolsRef.current = schools
  }, [schools])
  useEffect(() => {
    defaultSchoolRef.current = defaultSchoolId
  }, [defaultSchoolId])

  const nameRef = useRef<HTMLInputElement>(null)

  const [name, setName] = useState('')
  const [nameMy, setNameMy] = useState('')
  const [schoolId, setSchoolId] = useState('')
  const [level, setLevel] = useState<CEFRLevel>('A1')
  const [subLevel, setSubLevel] = useState<CEFRSubLevel | ''>('')
  const [source, setSource] = useState<ClassSource>('SLM')
  const [focusSkills, setFocusSkills] = useState<Skill[]>([...DEFAULT_FOCUS_SKILLS])
  const [schedule, setSchedule] = useState('')
  const [timezone, setTimezone] = useState('')
  const [nextLessonTopic, setNextLessonTopic] = useState('')
  const [notes, setNotes] = useState('')
  const [nameError, setNameError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // Reset the form each time the dialog opens (reads latest data via refs so
  // background Firestore updates never wipe what the teacher is typing).
  useEffect(() => {
    if (!open) return
    const list = schoolsRef.current
    const chosen = list.find((school) => school.id === defaultSchoolRef.current) ?? list[0]
    const startLevel: CEFRLevel = chosen?.level ?? 'A1'
    const startFocus =
      chosen?.focusSkills && chosen.focusSkills.length > 0
        ? chosen.focusSkills
        : [...DEFAULT_FOCUS_SKILLS]

    setName('')
    setNameMy('')
    setSchoolId(chosen?.id ?? '')
    setLevel(startLevel)
    setSubLevel('')
    setSource(chosen?.source ?? 'SLM')
    setFocusSkills(startFocus)
    setSchedule('')
    setTimezone(chosen?.timezone ?? '')
    setNextLessonTopic('')
    setNotes('')
    setNameError(null)
    setFormError(null)
    setSaving(false)

    const focusTimer = window.setTimeout(() => nameRef.current?.focus(), 80)
    return () => window.clearTimeout(focusTimer)
  }, [open])

  // Close on Escape and lock page scroll while the dialog is open.
  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [open, onClose])

  const handleSchoolChange = (nextSchoolId: string) => {
    setSchoolId(nextSchoolId)
    const selected = schools.find((school) => school.id === nextSchoolId)
    if (selected) {
      setLevel(selected.level)
      setSource(selected.source ?? 'SLM')
      setFocusSkills(
        selected.focusSkills && selected.focusSkills.length > 0
          ? selected.focusSkills
          : [...DEFAULT_FOCUS_SKILLS],
      )
      setSubLevel('')
      setSchedule('')
      setTimezone(selected.timezone ?? '')
    }
  }

  const toggleFocusSkill = (skill: Skill) => {
    setFormError(null)
    setFocusSkills((current) =>
      current.includes(skill)
        ? current.filter((entry) => entry !== skill)
        : SKILLS.filter((entry) => entry === skill || current.includes(entry)),
    )
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmedName = name.trim()

    if (!trimmedName) {
      setNameError("Enter the student's name.")
      nameRef.current?.focus()
      return
    }
    if (!schoolId) {
      setFormError('Choose a school for this student before saving.')
      return
    }
    if (focusSkills.length === 0) {
      setFormError('Choose at least one focus skill for this student.')
      return
    }

    setSaving(true)
    setFormError(null)
    setNameError(null)

    try {
      const student = await addStudent({
        name: trimmedName,
        nameMy: nameMy.trim() || undefined,
        schoolId,
        level,
        subLevel: subLevel || undefined,
        targetLevel: nextLevel(level) ?? level,
        source,
        focusSkills,
        schedule: schedule.trim() || undefined,
        scheduleTimezone: timezone.trim() || undefined,
        nextLessonTopic: nextLessonTopic.trim() || undefined,
        joinedAt: todayInputValue(),
        notes: notes.trim() || undefined,
      })
      chime('save')
      onCreated(student)
      onClose()
    } catch (error) {
      console.error('SayarLog: failed to add student.', error)
      setFormError('Could not save this student. Please try again.')
      setSaving(false)
    }
  }

  const knownSource = (CLASS_SOURCES as readonly string[]).includes(source)
  const selectedSchool = schools.find((school) => school.id === schoolId)

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <div
            aria-hidden="true"
            onClick={onClose}
            className="absolute inset-0 bg-[var(--overlay)] backdrop-blur-[3px]"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-student-title"
            initial={{ y: 28, opacity: 0, scale: 0.97 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 18, opacity: 0, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 330, damping: 30 }}
            className="glass-strong relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[28px] p-6 sm:p-7"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow">New learner</p>
                <h2
                  id="add-student-title"
                  className="mt-1.5 font-display text-[26px] font-medium leading-tight tracking-[-0.01em] text-ink"
                >
                  Add a student
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close dialog"
                className="-mr-1 -mt-1 rounded-full p-2 text-ink-mute transition-colors hover:bg-sage-soft hover:text-ink"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
              {schools.length === 0 ? (
                <p className="rounded-2xl border border-line bg-sage-soft px-4 py-3 text-[13px] leading-relaxed text-ink-soft">
                  A school is needed before adding students.{' '}
                  <Link to="/settings#schools" className="font-medium text-sage-strong underline">
                    Add a school in Settings
                  </Link>{' '}
                  or create one right here.
                </p>
              ) : null}

              <Field label="Full name" htmlFor="student-name" error={nameError}>
                <input
                  ref={nameRef}
                  id="student-name"
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value)
                    if (nameError) setNameError(null)
                  }}
                  className="field"
                  placeholder="e.g. Aung Kyaw"
                  autoComplete="off"
                  aria-invalid={nameError ? 'true' : undefined}
                />
              </Field>

              <Field
                label="Myanmar name"
                htmlFor="student-name-my"
                hint="Optional · Unicode supported"
              >
                <input
                  id="student-name-my"
                  value={nameMy}
                  onChange={(event) => setNameMy(event.target.value)}
                  className="field font-myanmar"
                  lang="my"
                  placeholder="ဥပမာ − သီရိအောင်"
                  autoComplete="off"
                />
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="School" htmlFor="student-school">
                  <select
                    id="student-school"
                    value={schoolId}
                    onChange={(event) => handleSchoolChange(event.target.value)}
                    className="field"
                    disabled={schools.length === 0}
                  >
                    {schools.length === 0 ? <option value="">No schools yet</option> : null}
                    {schools.map((school) => (
                      <option key={school.id} value={school.id}>
                        {school.name}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="Starting level" htmlFor="student-level">
                  <select
                    id="student-level"
                    value={level}
                    onChange={(event) => {
                      const next = event.target.value as CEFRLevel
                      setLevel(next)
                      if (subLevel && !subLevel.startsWith(next) && !(next === 'A1' && subLevel === 'Pre-A1')) {
                        setSubLevel('')
                      }
                    }}
                    className="field"
                  >
                    {CEFR_LEVELS.map((code) => (
                      <option key={code} value={code}>
                        {LEVEL_LABELS[code]}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Class source"
                  htmlFor="student-source"
                  hint={sourceHint(source)}
                >
                  <select
                    id="student-source"
                    value={source}
                    onChange={(event) => setSource(event.target.value as ClassSource)}
                    className="field"
                  >
                    {!knownSource ? <option value={source}>{source}</option> : null}
                    {CLASS_SOURCES.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field
                  label="CEFR sub-level"
                  htmlFor="student-sublevel"
                  hint="Optional · override per session"
                >
                  <select
                    id="student-sublevel"
                    value={subLevel}
                    onChange={(event) => setSubLevel(event.target.value as CEFRSubLevel | '')}
                    className="field"
                  >
                    <option value="">Use CEFR level only</option>
                    {CEFR_SUB_LEVELS.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Schedule override"
                  htmlFor="student-schedule"
                  hint={selectedSchool?.schedule ? `School: ${selectedSchool.schedule}` : 'Optional'}
                >
                  <input
                    id="student-schedule"
                    value={schedule}
                    onChange={(event) => setSchedule(event.target.value)}
                    className="field"
                    placeholder="e.g. Fri · 5:00 PM"
                    autoComplete="off"
                  />
                </Field>
                <Field label="Timezone" htmlFor="student-timezone" hint="Optional">
                  <input
                    id="student-timezone"
                    value={timezone}
                    onChange={(event) => setTimezone(event.target.value)}
                    className="field"
                    placeholder="e.g. Asia/Yangon"
                    autoComplete="off"
                  />
                </Field>
              </div>

              <Field
                label="Next lesson topic"
                htmlFor="student-next-topic"
                hint="Optional · shown on cards and profile"
              >
                <input
                  id="student-next-topic"
                  value={nextLessonTopic}
                  onChange={(event) => setNextLessonTopic(event.target.value)}
                  className="field"
                  placeholder="e.g. Supporting opinions with examples"
                  autoComplete="off"
                />
              </Field>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <span className="text-[13px] font-medium text-ink-soft">Focus skills</span>
                  <span className="text-[11px] text-ink-mute">
                    Pre-selected when logging a session
                  </span>
                </div>
                <div
                  role="group"
                  aria-label="Requested focus skills"
                  className="grid grid-cols-2 gap-2 sm:grid-cols-3"
                >
                  {SKILLS.map((skill) => {
                    const active = focusSkills.includes(skill)
                    return (
                      <button
                        key={skill}
                        type="button"
                        aria-pressed={active}
                        data-skill={skill}
                        style={skillStyle(skill)}
                        onClick={() => toggleFocusSkill(skill)}
                        className="skill-pick"
                      >
                        <SkillIcon skill={skill} size={14} />
                        {skill}
                      </button>
                    )
                  })}
                </div>
                <p className="text-[11px] leading-snug text-ink-mute">
                  One session can assess any subset of these skills — no duplicate entries needed.
                </p>
              </div>

              <p className="rounded-2xl border border-line bg-sage-soft px-4 py-3 text-[12.5px] leading-relaxed text-ink-soft">
                <span className="font-medium text-ink">{LEVEL_INFO[level].canDo}.</span>{' '}
                {nextLevel(level)
                  ? `Target level will be set to ${nextLevel(level)}.`
                  : 'This is the highest CEFR level — no higher target is set.'}{' '}
                <span className="text-ink-mute">{sourceHint(source)}.</span>
              </p>

              <Field label="Notes" htmlFor="student-notes" hint="Optional">
                <textarea
                  id="student-notes"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  className="field min-h-[76px] resize-y"
                  rows={3}
                  placeholder="Strengths, goals, or placement notes — English or Burmese."
                />
              </Field>

              {formError ? (
                <p role="alert" className="form-alert">
                  {formError}
                </p>
              ) : null}

              <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-between">
                <Link
                  to="/settings#schools"
                  onClick={onClose}
                  className="btn btn-ghost self-start px-2 text-[12px]"
                >
                  <Settings size={13} aria-hidden="true" />
                  Manage schools
                </Link>
                <div className="flex flex-col-reverse gap-2.5 sm:flex-row">
                  <button type="button" onClick={onClose} className="btn btn-soft" disabled={saving}>
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={saving || schools.length === 0}
                  >
                    {saving ? (
                      <>
                        <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
                        Adding…
                      </>
                    ) : (
                      <>
                        <UserPlus size={15} aria-hidden="true" />
                        Add student
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
