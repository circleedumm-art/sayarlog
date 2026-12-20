import type { ReactNode } from 'react'

interface FieldProps {
  label: string
  htmlFor: string
  hint?: ReactNode
  error?: string | null
  children: ReactNode
  className?: string
}

export function Field({ label, htmlFor, hint, error, children, className }: FieldProps) {
  return (
    <div className={className ? `space-y-1.5 ${className}` : 'space-y-1.5'}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <label htmlFor={htmlFor} className="text-[13px] font-medium text-ink-soft">
          {label}
        </label>
        {hint ? <span className="text-[11px] text-ink-mute">{hint}</span> : null}
      </div>
      {children}
      {error ? (
        <p className="text-xs leading-snug text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
