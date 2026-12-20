import { ATTENDANCE_STATUSES, type AttendanceStatus } from '../types'
import type { AttendanceSummary } from '../lib/progress'
import { classNames } from '../lib/utils'

export const ATTENDANCE_META: Record<AttendanceStatus, { label: string; hint: string }> = {
  present: { label: 'Present', hint: 'Attended the full session' },
  late: { label: 'Late', hint: 'Arrived late but attended and was assessed' },
  excused: { label: 'Excused', hint: 'Excused absence — saved as attendance only, no score' },
  absent: { label: 'Absent', hint: 'Missed the session — saved as attendance only, no score' },
}

export function AttendancePill({
  status,
  className,
}: {
  status: AttendanceStatus
  className?: string
}) {
  const meta = ATTENDANCE_META[status] ?? ATTENDANCE_META.present
  return (
    <span
      className={classNames('att-pill', className)}
      data-status={status}
      title={meta.hint}
    >
      <span className="att-dot" aria-hidden="true" />
      {meta.label}
    </span>
  )
}

interface AttendanceSelectorProps {
  value: AttendanceStatus
  onChange: (next: AttendanceStatus) => void
  label?: string
  className?: string
}

/** Four-state matte attendance control: present · late · excused · absent. */
export function AttendanceSelector({
  value,
  onChange,
  label = 'Attendance',
  className,
}: AttendanceSelectorProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className={classNames('flex flex-wrap items-center gap-1.5', className)}
    >
      {ATTENDANCE_STATUSES.map((status) => {
        const active = value === status
        return (
          <button
            key={status}
            type="button"
            aria-pressed={active}
            data-status={status}
            title={ATTENDANCE_META[status].hint}
            onClick={() => onChange(status)}
            className="att-option"
          >
            <span className="att-dot" aria-hidden="true" />
            {ATTENDANCE_META[status].label}
          </button>
        )
      })}
    </div>
  )
}

/** Compact attendance count chips for a set of sessions. */
export function AttendanceSummaryChips({
  summary,
  className,
}: {
  summary: AttendanceSummary
  className?: string
}) {
  return (
    <div className={classNames('flex flex-wrap items-center gap-1.5', className)}>
      {ATTENDANCE_STATUSES.map((status) => (
        <span key={status} className="att-pill" data-status={status}>
          <span className="att-dot" aria-hidden="true" />
          <span className="font-semibold tabular-nums">{summary[status]}</span>
          <span>{ATTENDANCE_META[status].label}</span>
        </span>
      ))}
      <span className="chip">
        Attendance{' '}
        <span className="font-semibold tabular-nums text-ink">
          {summary.rate === null ? '—' : `${summary.rate}%`}
        </span>
      </span>
    </div>
  )
}
