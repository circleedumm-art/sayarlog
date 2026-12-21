import type { ClassSource } from '../types'
import { classNames } from '../lib/utils'
import { usePreferences } from '../lib/preferences'
import { resolveSchoolTag } from '../data/sources'

interface SourceFilterPillsProps {
  value: 'All' | ClassSource
  options: ClassSource[]
  onChange: (next: 'All' | ClassSource) => void
  counts?: Partial<Record<string, number>>
  allLabel?: string
  label?: string
  className?: string
}

export function SourceFilterPills({
  value,
  options,
  onChange,
  counts,
  allLabel = 'All',
  label = 'Filter by school tag',
  className,
}: SourceFilterPillsProps) {
  const { schoolTags } = usePreferences()
  const items: Array<'All' | ClassSource> = ['All', ...options]
  return (
    <div
      role="group"
      aria-label={label}
      className={classNames('flex flex-wrap items-center gap-1.5', className)}
    >
      {items.map((item) => {
        const active = value === item
        const count = counts?.[item]
        const tag = item === 'All' ? null : resolveSchoolTag(item, schoolTags)
        return (
          <button
            key={item}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(item)}
            className={classNames(
              'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors duration-200',
              active
                ? 'border-transparent bg-sage-strong text-on-sage shadow-soft'
                : 'border-line bg-input text-ink-soft hover:border-line-strong hover:text-ink',
            )}
          >
            {tag ? (
              <>
                <span aria-hidden="true">{tag.emoji}</span>
                {tag.label}
              </>
            ) : (
              allLabel
            )}
            {typeof count === 'number' ? (
              <span
                className={classNames(
                  'text-[10.5px] tabular-nums',
                  active ? 'opacity-80' : 'text-ink-mute',
                )}
              >
                {count}
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
