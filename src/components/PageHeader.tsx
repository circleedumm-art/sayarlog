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
        <h1 className="font-display text-[clamp(1.75rem,3.6vw,2.35rem)] font-medium leading-[1.04] tracking-[-0.02em] text-ink">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-2 max-w-[62ch] text-[13.5px] leading-relaxed text-ink-soft">
            {subtitle}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2.5">{actions}</div> : null}
    </div>
  )
}
