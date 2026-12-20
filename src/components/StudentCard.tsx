import { ArrowUpRight, CalendarDays, Clock, School as SchoolIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { BAND_CLASS, getScoreBand } from '../data/cefr'
import type { StudentSummary } from '../lib/progress'
import { formatRelativeDate } from '../lib/utils'
import type { School, Skill, Student } from '../types'
import { Avatar } from './Avatar'
import { LevelBadge } from './LevelBadge'
import { ScoreRing } from './ScoreRing'
import { SkillPill } from './SkillPill'
import { SourceBadge } from './SourceBadge'

interface StudentCardProps {
  student: Student
  school?: School
  summary: StudentSummary
  /** Muted category tint so neighbouring cards keep hierarchy. */
  tint?: 'sage' | 'coral' | 'amber' | 'indigo' | 'plum'
  /** Lesson topic that matched the dashboard search, when searching */
  matchedTopic?: string
}

function lastActiveLabel(date: string | null): string {
  if (!date) return 'No sessions yet'
  const relative = formatRelativeDate(date)
  if (relative === 'Today') return 'Last active today'
  if (relative === 'Yesterday') return 'Last active yesterday'
  return `Last active ${relative}`
}

export function StudentCard({ student, school, summary, tint = 'sage', matchedTopic }: StudentCardProps) {
  const band = summary.average === null ? null : getScoreBand(summary.average)
  const countLabel =
    summary.count === 0
      ? 'No scored sessions yet'
      : `${summary.count} session${summary.count === 1 ? '' : 's'} logged`
  const focusSkills: Skill[] = student.focusSkills ?? []
  const schedule = student.schedule || school?.schedule
  const timezone = student.scheduleTimezone || school?.timezone
  const nextTopic =
    student.nextLessonTopic ?? summary.latest?.nextLessonTopic ?? summary.sessions[0]?.nextLessonTopic

  return (
    <Link
      to={`/students/${student.id}`}
      data-tint={tint}
      className="glass card-interactive lift card-pad-sm group flex h-full flex-col rounded-[24px]"
      aria-label={`Open ${student.name}'s profile`}
    >
      <div className="flex items-start gap-3">
        <Avatar name={student.name} size="md" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold leading-tight text-ink">
            {student.name}
          </p>
          {student.nameMy ? (
            <p
              lang="my"
              className="mt-0.5 truncate font-myanmar text-[12.5px] leading-snug text-ink-mute"
            >
              {student.nameMy}
            </p>
          ) : null}
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="chip px-2 py-0.5 text-[10.5px]">
              <SchoolIcon size={11} aria-hidden="true" />
              <span className="max-w-[130px] truncate">{school?.name ?? 'Unassigned'}</span>
            </span>
            <SourceBadge source={student.source} />
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <LevelBadge level={student.level} />
          <span className="text-[10px] font-medium text-ink-mute">
            {student.subLevel ? `${student.subLevel} · ` : ''}Target {student.targetLevel}
          </span>
        </div>
      </div>

      {focusSkills.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-1">
          {focusSkills.slice(0, 3).map((skill) => (
            <SkillPill key={skill} skill={skill} />
          ))}
          {focusSkills.length > 3 ? (
            <span className="chip px-2 py-0.5 text-[10.5px]">+{focusSkills.length - 3}</span>
          ) : null}
        </div>
      ) : null}

      {schedule ? (
        <p className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-ink-mute">
          <span className="inline-flex items-center gap-1">
            <CalendarDays size={11} aria-hidden="true" />
            {schedule}
          </span>
          {timezone ? (
            <span className="inline-flex items-center gap-1">
              <Clock size={11} aria-hidden="true" />
              {timezone}
            </span>
          ) : null}
        </p>
      ) : null}

      {nextTopic || matchedTopic ? (
        <p className="mt-2.5 line-clamp-1 rounded-xl border border-line bg-input px-2.5 py-1.5 text-[11.5px] text-ink-soft">
          <span className="font-semibold text-ink-mute">
            {matchedTopic ? 'Matched topic: ' : 'Next lesson: '}
          </span>
          {matchedTopic ?? nextTopic}
        </p>
      ) : null}

      <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-3.5 [margin-top:auto]">
        <div className="min-w-0 pt-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {band ? (
              <span className={`band ${BAND_CLASS[band.key]}`}>{band.label}</span>
            ) : (
              <span className="unassessed-label">Unassessed</span>
            )}
            <span className="text-[11px] text-ink-mute">
              {summary.attendance.rate !== null
                ? `${summary.attendance.rate}% attendance`
                : 'No register yet'}
            </span>
          </div>
          <p className="mt-1.5 truncate text-[11.5px] text-ink-mute">
            {countLabel} · {lastActiveLabel(summary.lastDate)}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <ScoreRing score={summary.average} size={52} strokeWidth={5} />
          <ArrowUpRight
            size={16}
            aria-hidden="true"
            className="text-ink-mute transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-sage-strong"
          />
        </div>
      </div>
    </Link>
  )
}
