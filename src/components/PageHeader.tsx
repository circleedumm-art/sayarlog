import type { ReactNode } from 'react'

interface PageHeaderProps {
  eyebrow?: ReactNode
  title: string
  subtitle?: string
  actions?: ReactNode
}

export function PageHeader({ eyebrow, title, subtitle, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
      <div className="max-w-2xl">
        {eyebrow ? (
          <div className="eyebrow mb-2.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            {eyebrow}
          </div>
        ) : null}
        <h1 className="font-display text-[clamp(1.9rem,4vw,2.6rem)] font-medium leading-[1.05] tracking-[-0.015em] text-ink">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-2.5 text-[14.5px] leading-relaxed text-ink-soft">{subtitle}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2.5">{actions}</div> : null}
    </div>
  )
}
