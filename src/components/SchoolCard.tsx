import { CalendarDays, ChevronRight, Clock, School as SchoolIcon, Users } from 'lucide-react'
import { formatNumber } from '../lib/myanmarDigits'
import { usePreferences } from '../lib/preferences'
import type { SchoolSummary } from '../lib/progress'
import { classNames } from '../lib/utils'
import { LevelBadge } from './LevelBadge'
import { SourceBadge } from './SourceBadge'
import type { CardTint } from './StatCard'

interface SchoolCardProps {
  summary: SchoolSummary
  active: boolean
  tint?: CardTint
  onSelect: () => void
}

/** Compact matte card for a manually managed school / class. */
export function SchoolCard({ summary, active, tint = 'sage', onSelect }: SchoolCardProps) {
  const { myanmarNumerals } = usePreferences()
  const num = (value: number | string) => formatNumber(value, myanmarNumerals)
  const { school, studentCount, sessionCount, attendanceRate } = summary

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      data-tint={tint}
      title={active ? 'Click to clear the group filter' : `Show only learners in ${school.name}`}
      className={classNames(
        'glass card-interactive lift card-pad-sm flex h-full flex-col rounded-[24px] text-left',
        active && 'border-sage-strong/70 ring-1 ring-sage-strong/25',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="skill-tile h-10 w-10 rounded-2xl" data-skill="Reading">
            <SchoolIcon size={18} strokeWidth={1.8} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate font-display text-[18px] font-medium leading-tight text-ink">
              {school.name}
            </h3>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-ink-mute">
              {school.schedule ? (
                <span className="inline-flex items-center gap-1">
                  <CalendarDays size={11} aria-hidden="true" />
                  {school.schedule}
                </span>
              ) : (
                <span>No schedule set</span>
              )}
              {school.timezone ? (
                <span className="inline-flex items-center gap-1">
                  <Clock size={11} aria-hidden="true" />
                  {school.timezone}
                </span>
              ) : null}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <LevelBadge level={school.level} />
          <SourceBadge source={school.source} />
        </div>
      </div>

      {school.description ? (
        <p className="mt-2.5 line-clamp-2 text-[12.5px] leading-relaxed text-ink-soft">
          {school.description}
        </p>
      ) : null}

      <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-line pt-3 text-[11.5px] text-ink-soft">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <Users size={12} aria-hidden="true" />
          {num(studentCount)} student{studentCount === 1 ? '' : 's'}
        </span>
        <span className="flex items-center gap-1.5 text-ink-mute">
          <span className="pr-6">
            {`${num(sessionCount)} session${sessionCount === 1 ? '' : 's'}`}
            {attendanceRate !== null ? ` · ${num(attendanceRate)}% present` : ''}
          </span>
          <span className="card-chevron card-chevron-corner h-6 w-6" aria-hidden="true">
            <ChevronRight size={13} />
          </span>
        </span>
      </div>
    </button>
  )
}
