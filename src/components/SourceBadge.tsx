import type { ClassSource } from '../types'
import { classNames } from '../lib/utils'

interface SourceBadgeProps {
  source: ClassSource
  className?: string
  /** Hide the leading programme code on very tight layouts */
  short?: boolean
}

/** Compact matte pill showing where a learner / group / session came from. */
export function SourceBadge({ source, className, short = false }: SourceBadgeProps) {
  return (
    <span
      className={classNames('source-badge', className)}
      data-source={source}
      title={`Class origin: ${source}`}
    >
      <span className="source-badge-dot" aria-hidden="true" />
      <span className="truncate">{short ? source.split(' ')[0] : source}</span>
    </span>
  )
}
