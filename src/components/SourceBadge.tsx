import type { ClassSource } from '../types'
import { classNames } from '../lib/utils'
import { usePreferences } from '../lib/preferences'
import { resolveSchoolTag } from '../data/sources'

interface SourceBadgeProps {
  source: ClassSource
  className?: string
  /** Hide the label on very tight layouts */
  short?: boolean
}

/** Compact matte pill showing a learner / group school tag (emoji + label). */
export function SourceBadge({ source, className, short = false }: SourceBadgeProps) {
  const { schoolTags } = usePreferences()
  const tag = resolveSchoolTag(source, schoolTags)
  const label = short ? (tag.label.split(' ')[0] ?? tag.label) : tag.label
  return (
    <span
      className={classNames('source-badge', className)}
      data-source={tag.id}
      title={`School tag: ${tag.label}${tag.hint ? ` — ${tag.hint}` : ''}`}
    >
      <span aria-hidden="true" className="leading-none">
        {tag.emoji}
      </span>
      <span className="truncate">{label}</span>
    </span>
  )
}
