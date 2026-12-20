import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description: string
  action?: ReactNode
  className?: string
}

export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={`glass flex flex-col items-center justify-center rounded-[26px] px-6 py-14 text-center ${className ?? ''}`}
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-sage-soft text-sage-strong">
        <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
      </span>
      <h2 className="mt-4 font-display text-[22px] font-medium leading-tight text-ink">{title}</h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-soft">{description}</p>
      {action ? <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">{action}</div> : null}
    </div>
  )
}
