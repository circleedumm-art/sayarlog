import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Check, GraduationCap, Plus, School as SchoolIcon, Sparkles, UserPlus, X } from 'lucide-react'
import { useData } from '../lib/store'
import { usePreferences } from '../lib/preferences'
import { classNames } from '../lib/utils'

export const ONBOARDING_DISMISSED_KEY = 'sayarlog:onboarding-dismissed:v1'

interface OnboardingTutorialProps {
  /** Opens the add-student dialog owned by the dashboard. */
  onAddStudent: () => void
}

/**
 * Dismissible 3-step onboarding checklist for brand-new or emptied accounts:
 *  1. Add a school
 *  2. Add a student & schedule
 *  3. Log the first 90-minute session
 * It hides itself once dismissed and never blocks the rest of the dashboard.
 */
export function OnboardingTutorial({ onAddStudent }: OnboardingTutorialProps) {
  const { schools, students, sessions } = useData()
  const { motionEnabled, chime } = usePreferences()
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(ONBOARDING_DISMISSED_KEY) === '1'
    } catch {
      return false
    }
  })

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  function dismiss() {
    setDismissed(true)
    try {
      window.localStorage.setItem(ONBOARDING_DISMISSED_KEY, '1')
    } catch {
      // Ignore storage failures — still hidden for this session.
    }
    chime('toggle')
  }

  const hasSchool = schools.length > 0
  const hasStudent = students.length > 0
  const hasSession = sessions.some((session) => !session.attendanceOnly) || sessions.length > 0
  const hasNinetyMinute = sessions.some((session) => session.durationMin >= 90)

  const steps = [
    {
      title: 'Add a school',
      description: 'Create your class or study group with its level and weekly schedule.',
      done: hasSchool,
      action: (
        <Link to="/settings#schools" className="btn btn-soft px-3 py-1.5 text-[12px] no-underline">
          <SchoolIcon size={13} aria-hidden="true" />
          {hasSchool ? 'Manage schools' : 'Add a school'}
        </Link>
      ),
    },
    {
      title: 'Add a student & schedule',
      description: 'Give each learner a name, CEFR level and teaching days so streaks follow your timetable.',
      done: hasStudent,
      action: (
        <button
          type="button"
          onClick={onAddStudent}
          className="btn btn-soft px-3 py-1.5 text-[12px]"
        >
          <UserPlus size={13} aria-hidden="true" />
          {hasStudent ? 'Add another student' : 'Add a student'}
        </button>
      ),
    },
    {
      title: 'Log your first 90-min session',
      description: 'Run a quick traffic-light check, save the session and copy a calm recap.',
      done: hasSession,
      action: (
        <Link to="/log?duration=90" className="btn btn-primary px-3 py-1.5 text-[12px] no-underline">
          <Plus size={13} aria-hidden="true" />
          {hasNinetyMinute ? 'Log a session' : 'Log 90-min session'}
        </Link>
      ),
    },
  ]

  if (dismissed) return null

  const completed = steps.filter((step) => step.done).length
  const allDone = completed === steps.length

  return (
    <motion.section
      aria-labelledby="onboarding-heading"
      data-tint="amber"
      initial={motionEnabled ? { opacity: 0, y: 12 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={motionEnabled ? { duration: 0.35, ease: [0.22, 1, 0.36, 1] } : { duration: 0 }}
      className="glass card-pad relative rounded-[28px]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="skill-tile h-10 w-10 rounded-2xl" data-skill="Speaking">
            <GraduationCap size={18} aria-hidden="true" />
          </span>
          <div>
            <p className="eyebrow">
              <Sparkles size={12} aria-hidden="true" />
              Getting started
            </p>
            <h2
              id="onboarding-heading"
              className="section-heading mt-0.5 font-display text-[21px] font-medium leading-tight text-ink"
            >
              {allDone ? 'You’re all set — happy teaching!' : 'Set up your notebook in 3 quick steps'}
            </h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">
              {allDone
                ? 'Your school, first learner and first session are in place. You can dismiss this guide now.'
                : `${completed} of ${steps.length} done. This checklist disappears once you dismiss it.`}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss onboarding guide"
          className="btn btn-ghost h-8 w-8 shrink-0 rounded-full px-0 py-0"
        >
          <X size={15} aria-hidden="true" />
        </button>
      </div>

      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--range-track)]" aria-hidden="true">
        <motion.div
          className="h-full rounded-full bg-sage-strong"
          initial={motionEnabled ? { width: 0 } : false}
          animate={{ width: `${(completed / steps.length) * 100}%` }}
          transition={motionEnabled ? { duration: 0.5, ease: [0.22, 1, 0.36, 1] } : { duration: 0 }}
        />
      </div>

      <ol className="density-grid mt-4 grid gap-3 md:grid-cols-3">
        {steps.map((step, index) => (
          <motion.li
            key={step.title}
            initial={motionEnabled ? { opacity: 0, y: 10 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={
              motionEnabled
                ? { duration: 0.32, delay: 0.08 + index * 0.07, ease: [0.22, 1, 0.36, 1] }
                : { duration: 0 }
            }
            className={classNames(
              'flex h-full flex-col justify-between gap-3 rounded-2xl border px-3.5 py-3 transition-colors',
              step.done
                ? 'border-sage-strong/40 bg-sage-soft/45'
                : 'border-line bg-input',
            )}
          >
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={classNames(
                    'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold',
                    step.done
                      ? 'bg-sage-strong text-[var(--on-sage)]'
                      : 'border border-line bg-glass text-ink-soft',
                  )}
                >
                  {step.done ? <Check size={13} aria-hidden="true" /> : index + 1}
                </span>
                <p className="text-[13px] font-semibold leading-tight text-ink">{step.title}</p>
              </div>
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink-soft">
                {step.description}
              </p>
            </div>
            <div className="flex">{step.action}</div>
          </motion.li>
        ))}
      </ol>

      {allDone ? (
        <div className="mt-4 flex justify-end">
          <button type="button" onClick={dismiss} className="btn btn-primary px-3.5 py-2 text-[12.5px]">
            <Check size={14} aria-hidden="true" />
            Finish setup
          </button>
        </div>
      ) : null}
    </motion.section>
  )
}
