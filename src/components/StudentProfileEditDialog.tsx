import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { LoaderCircle, Save, X } from 'lucide-react'
import { MY_COPY } from '../lib/copy/my'
import { LEVEL_INFO, SKILLS, nextLevel } from '../data/cefr'
import { DEFAULT_FOCUS_SKILLS, resolveSchoolTag } from '../data/sources'
import { skillStyle } from '../data/skills'
import { normalizeExamInterval } from '../lib/examCadence'
import { usePreferences } from '../lib/preferences'
import { useData } from '../lib/store'
import type { CEFRLevel, ClassSource, Skill, Student } from '../types'
import { CefrLevelSelect } from './CefrLevelSelect'
import { Field } from './Field'
import { SkillIcon } from './SkillIcon'

interface StudentProfileEditDialogProps {
  open: boolean
  student: Student
  onClose: () => void
  onSaved: () => void
}

export function StudentProfileEditDialog({
  open,
  student,
  onClose,
  onSaved,
}: StudentProfileEditDialogProps) {
  const { schools, updateStudent } = useData()
  const { chime, schoolTags } = usePreferences()
  const nameRef = useRef<HTMLInputElement>(null)

  const [name, setName] = useState(student.name)
  const [nameMy, setNameMy] = useState(student.nameMy ?? '')
  const [schoolId, setSchoolId] = useState(student.schoolId)
  const [level, setLevel] = useState<CEFRLevel>(student.level)
  const [targetLevel, setTargetLevel] = useState<CEFRLevel>(student.targetLevel)
  const [source, setSource] = useState<ClassSource>(student.source)
  const [age, setAge] = useState(student.age ? String(student.age) : '')
  const [occupation, setOccupation] = useState(student.occupation ?? '')
  const [learningGoal, setLearningGoal] = useState(student.learningGoal ?? '')
  const [focusSkills, setFocusSkills] = useState<Skill[]>(
    student.focusSkills && student.focusSkills.length > 0
      ? student.focusSkills
      : [...DEFAULT_FOCUS_SKILLS],
  )
  const [schedule, setSchedule] = useState(student.schedule ?? '')
  const [timezone, setTimezone] = useState(student.scheduleTimezone ?? '')
  const [examInterval, setExamInterval] = useState(
    student.examInterval !== undefined ? String(student.examInterval) : '',
  )
  const [notes, setNotes] = useState(student.notes ?? '')
  const [nameError, setNameError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const studentRef = useRef(student)
  useEffect(() => {
    studentRef.current = student
  }, [student])

  // Reset the form each time the dialog opens or switches learner.
  useEffect(() => {
    if (!open) return
    const current = studentRef.current
    setName(current.name)
    setNameMy(current.nameMy ?? '')
    setSchoolId(current.schoolId)
    setLevel(current.level)
    setTargetLevel(current.targetLevel)
    setSource(current.source)
    setAge(current.age ? String(current.age) : '')
    setOccupation(current.occupation ?? '')
    setLearningGoal(current.learningGoal ?? '')
    setFocusSkills(
      current.focusSkills && current.focusSkills.length > 0
        ? current.focusSkills
        : [...DEFAULT_FOCUS_SKILLS],
    )
    setSchedule(current.schedule ?? '')
    setTimezone(current.scheduleTimezone ?? '')
    setExamInterval(current.examInterval !== undefined ? String(current.examInterval) : '')
    setNotes(current.notes ?? '')
    setNameError(null)
    setFormError(null)
    setSaving(false)
    const focusTimer = window.setTimeout(() => nameRef.current?.focus(), 80)
    return () => window.clearTimeout(focusTimer)
  }, [open, student.id])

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

  const handleLevelChange = (next: CEFRLevel) => {
    const previousNext = nextLevel(level)
    setLevel(next)
    if (targetLevel === level || targetLevel === previousNext) {
      setTargetLevel(nextLevel(next) ?? next)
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
      setFormError('Choose a group for this student before saving.')
      return
    }
    const ageNumber = age.trim() ? Number(age) : undefined
    if (ageNumber !== undefined && (!Number.isFinite(ageNumber) || ageNumber < 1 || ageNumber > 120)) {
      setFormError('Enter an age between 1 and 120, or leave it blank.')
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
      await updateStudent(student.id, {
        name: trimmedName,
        nameMy: nameMy.trim() || undefined,
        schoolId,
        level,
        targetLevel,
        source,
        age: ageNumber !== undefined ? Math.round(ageNumber) : undefined,
        occupation: occupation.trim(),
        learningGoal: learningGoal.trim(),
        focusSkills,
        schedule: schedule.trim(),
        scheduleTimezone: timezone.trim(),
        examInterval: normalizeExamInterval(examInterval),
        notes: notes.trim(),
      })
      chime('save')
      onSaved()
      onClose()
    } catch (error) {
      console.error('SayarLog: failed to update student profile.', error)
      setFormError('Could not save this profile. Please try again.')
      setSaving(false)
    }
  }

  const selectedSchool = schools.find((school) => school.id === schoolId)
  const selectedTag = resolveSchoolTag(source, schoolTags)
  const knownSource = schoolTags.some((tag) => tag.id === source)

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
            aria-labelledby="edit-student-title"
            initial={{ y: 28, opacity: 0, scale: 0.97 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 18, opacity: 0, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 330, damping: 30 }}
            className="glass-strong relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[28px] p-6 sm:p-7"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow">Student profile</p>
                <h2
                  id="edit-student-title"
                  className="mt-1.5 font-display text-[26px] font-medium leading-tight tracking-[-0.01em] text-ink"
                >
                  Edit {student.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close edit profile dialog"
                className="-mr-1 -mt-1 rounded-full p-2 text-ink-mute transition-colors hover:bg-sage-soft hover:text-ink"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={(event) => void handleSubmit(event)} noValidate className="mt-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Full name" htmlFor="edit-student-name" error={nameError}>
                  <input
                    ref={nameRef}
                    id="edit-student-name"
                    value={name}
                    onChange={(event) => {
                      setName(event.target.value)
                      if (nameError) setNameError(null)
                    }}
                    className="field"
                    autoComplete="off"
                    aria-invalid={nameError ? 'true' : undefined}
                  />
                </Field>
                <Field label="Myanmar name" htmlFor="edit-student-name-my" hint="Optional · Unicode">
                  <input
                    id="edit-student-name-my"
                    value={nameMy}
                    onChange={(event) => setNameMy(event.target.value)}
                    className="field font-myanmar"
                    lang="my"
                    placeholder={MY_COPY.ui.myanmarNamePlaceholder}
                    autoComplete="off"
                  />
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Group" htmlFor="edit-student-school">
                  <select
                    id="edit-student-school"
                    value={schoolId}
                    onChange={(event) => setSchoolId(event.target.value)}
                    className="field"
                    disabled={schools.length === 0}
                  >
                    {schools.length === 0 ? <option value="">No groups yet</option> : null}
                    {!schools.some((school) => school.id === schoolId) && schoolId ? (
                      <option value={schoolId}>Current group</option>
                    ) : null}
                    {schools.map((school) => (
                      <option key={school.id} value={school.id}>
                        {school.name}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="School tag" htmlFor="edit-student-source" hint={selectedTag.hint}>
                  <select
                    id="edit-student-source"
                    value={source}
                    onChange={(event) => setSource(event.target.value as ClassSource)}
                    className="field"
                  >
                    {!knownSource ? (
                      <option value={source}>
                        {selectedTag.emoji} {selectedTag.label}
                      </option>
                    ) : null}
                    {schoolTags.map((tag) => (
                      <option key={tag.id} value={tag.id}>
                        {tag.emoji} {tag.label}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Current level" htmlFor="edit-student-level">
                  <CefrLevelSelect
                    id="edit-student-level"
                    value={level}
                    onChange={handleLevelChange}
                  />
                </Field>
                <Field label="Target level" htmlFor="edit-student-target-level">
                  <CefrLevelSelect
                    id="edit-student-target-level"
                    value={targetLevel}
                    onChange={setTargetLevel}
                  />
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Age" htmlFor="edit-student-age" hint="Optional">
                  <input
                    id="edit-student-age"
                    type="number"
                    min={1}
                    max={120}
                    value={age}
                    onChange={(event) => setAge(event.target.value)}
                    className="field"
                    placeholder="e.g. 22"
                    autoComplete="off"
                  />
                </Field>
                <div className="sm:col-span-2">
                  <Field label="Occupation / study" htmlFor="edit-student-occupation" hint="Optional">
                    <input
                      id="edit-student-occupation"
                      value={occupation}
                      onChange={(event) => setOccupation(event.target.value)}
                      className="field"
                      placeholder="e.g. University student, nurse"
                      autoComplete="off"
                    />
                  </Field>
                </div>
              </div>

              <Field
                label="Learning goal"
                htmlFor="edit-student-goal"
                hint="Optional · what the learner wants English for"
              >
                <input
                  id="edit-student-goal"
                  value={learningGoal}
                  onChange={(event) => setLearningGoal(event.target.value)}
                  className="field"
                  placeholder="e.g. Speak confidently in team meetings"
                  autoComplete="off"
                />
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Schedule override"
                  htmlFor="edit-student-schedule"
                  hint={selectedSchool?.schedule ? `Group: ${selectedSchool.schedule}` : 'Optional'}
                >
                  <input
                    id="edit-student-schedule"
                    value={schedule}
                    onChange={(event) => setSchedule(event.target.value)}
                    className="field"
                    placeholder="e.g. Fri · 5:00 PM"
                    autoComplete="off"
                  />
                </Field>
                <Field label="Timezone" htmlFor="edit-student-timezone" hint="Optional">
                  <input
                    id="edit-student-timezone"
                    value={timezone}
                    onChange={(event) => setTimezone(event.target.value)}
                    className="field"
                    placeholder="e.g. Asia/Yangon"
                    autoComplete="off"
                  />
                </Field>
              </div>

              <Field
                label="Exam interval override"
                htmlFor="edit-student-exam-interval"
                hint={
                  selectedSchool?.examInterval !== undefined
                    ? `Sessions between exams · group uses ${selectedSchool.examInterval} · blank inherits group`
                    : 'Sessions between exams · blank inherits group or default 8'
                }
              >
                <input
                  id="edit-student-exam-interval"
                  type="number"
                  min={1}
                  max={52}
                  inputMode="numeric"
                  value={examInterval}
                  onChange={(event) => setExamInterval(event.target.value)}
                  className="field"
                  placeholder="8"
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
                  aria-label="Focus skills"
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
              </div>

              <p className="rounded-2xl border border-line bg-sage-soft px-4 py-3 text-[12.5px] leading-relaxed text-ink-soft">
                <span className="font-medium text-ink">{LEVEL_INFO[level].canDo}.</span> Target
                level: {targetLevel} · {selectedTag.emoji} {selectedTag.label}
                {selectedTag.hint ? ` — ${selectedTag.hint}` : ''}
              </p>

              <Field label="Notes" htmlFor="edit-student-notes" hint="Optional · English or Burmese">
                <textarea
                  id="edit-student-notes"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  className="field min-h-[84px] resize-y"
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
                  to="/settings#tags"
                  onClick={onClose}
                  className="btn btn-ghost self-start px-2 text-[12px]"
                >
                  Manage school tags
                </Link>
                <div className="flex flex-col-reverse gap-2.5 sm:flex-row">
                  <button type="button" onClick={onClose} className="btn btn-soft" disabled={saving}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? (
                      <>
                        <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
                        Saving…
                      </>
                    ) : (
                      <>
                        <Save size={15} aria-hidden="true" />
                        Save profile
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
