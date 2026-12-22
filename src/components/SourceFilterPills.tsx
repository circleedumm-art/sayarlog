import type { ClassSource } from '../types'
import { classNames } from '../lib/utils'
import { usePreferences } from '../lib/preferences'
import { resolveSchoolTag } from '../data/sources'
import { SegmentedControl } from './SegmentedControl'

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
    <SegmentedControl<'All' | ClassSource>
      layoutId="source-filter-pills"
      label={label}
      className={classNames('max-w-full', className)}
      value={value}
      onChange={onChange}
      options={items.map((item) => {
        const active = value === item
        const count = counts?.[item]
        const tag = item === 'All' ? null : resolveSchoolTag(item, schoolTags)
        return {
          id: item,
          label: (
            <>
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
            </>
          ),
          className: 'px-3 py-1.5 text-[12px]',
        }
      })}
    />
  )
}
