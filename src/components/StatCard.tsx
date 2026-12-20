import type { ReactNode } from 'react'
import { ChevronRight, type LucideIcon } from 'lucide-react'
import { classNames } from '../lib/utils'

export type CardTint = 'sage' | 'coral' | 'amber' | 'indigo' | 'plum'

const ICON_TINT: Record<CardTint, string> = {
  sage: 'bg-sage-soft text-sage-strong',
  coral: 'bg-coral-soft text-coral',
  amber: 'bg-amber-soft text-amber',
  indigo: 'bg-[var(--indigo-soft)] text-[var(--indigo)]',
  plum: 'bg-[var(--plum-soft)] text-[var(--plum)]',
}

interface StatCardProps {
  label: string
  value: ReactNode
  hint?: ReactNode
  icon: LucideIcon
  className?: string
  /** Muted category tint so neighbouring cards keep hierarchy. */
  tint?: CardTint
  /** When provided the card becomes a button that runs this action. */
  onClick?: () => void
  /** Accessible name for the interactive card (defaults to label + value). */
  ariaLabel?: string
  /** Optional pressed state for toggle-style cards. */
  pressed?: boolean
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  className,
  tint = 'sage',
  onClick,
  ariaLabel,
  pressed,
}: StatCardProps) {
  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="pt-1 text-[11px] font-semibold uppercase tracking-[0.13em] text-ink-mute">
          {label}
        </p>
        <span
          className={classNames(
            'flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors duration-200',
            ICON_TINT[tint],
          )}
        >
          <Icon size={15} strokeWidth={1.8} aria-hidden="true" />
        </span>
      </div>
      <p className="mt-2 font-display text-[27px] font-semibold leading-none tracking-[-0.01em] text-ink tabular-nums sm:text-[31px]">
        {value}
      </p>
      {hint ? <p className="mt-2 pr-5 text-[11.5px] leading-snug text-ink-soft">{hint}</p> : null}
      {onClick ? (
        <span className="card-chevron card-chevron-corner h-6 w-6" aria-hidden="true">
          <ChevronRight size={13} />
        </span>
      ) : null}
    </>
  )

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel ?? `${label}: ${typeof value === 'string' || typeof value === 'number' ? value : ''}`}
        aria-pressed={pressed}
        data-tint={tint}
        className={classNames(
          'glass card-interactive lift card-pad-sm group block w-full rounded-[24px] text-left',
          className,
        )}
      >
        {content}
      </button>
    )
  }

  return (
    <div data-tint={tint} className={classNames('glass card-pad-sm rounded-[24px]', className)}>
      {content}
    </div>
  )
}
